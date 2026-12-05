import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {encodeSave,decodeSave,saveGame,saveKeysFor,MAX_SAVE_CHARACTERS} from '../src/persistence.js';
import {cloudLoadWithoutBrowserWrite} from '../src/player-save.js';
import {exitSaveMessage} from '../src/release-watch.js';
const building=(name)=>{const g=createGame(41);g.characters[0].name=name;return g;};
const now=1000;
const quota=new DOMException('full','QuotaExceededError');
const keys=saveKeysFor('fixture',1);
const raw=g=>encodeSave(g,now);
function storageFor(snapshot={}){
 const entries=new Map(Object.entries(snapshot));
 return {getItem:k=>entries.get(k)??null,setItem:(k,v)=>{entries.set(k,v);},removeItem:k=>{entries.delete(k);}};
}
test('a full browser never overwrites a valid primary or backup if a new primary cannot fit',()=>{
 const old=raw(building('Old')), backup=raw(building('Backup'));
 const st=storageFor({[keys.saveKey]:old,[keys.backupKey]:backup});const write=st.setItem;
 st.setItem=(k,v)=>{if(k===keys.saveKey)throw quota;write(k,v);};
 assert.throws(()=>saveGame(st,building('Fresh'),now+1,keys),{name:'QuotaExceededError'});
 assert.equal(st.getItem(keys.saveKey),old);assert.equal(st.getItem(keys.backupKey),backup);
});
test('a newly validated primary is still kept if there is no room for a backup refresh',()=>{
 const old=raw(building('Old')), backup=raw(building('Backup'));
 const st=storageFor({[keys.saveKey]:old,[keys.backupKey]:backup});const write=st.setItem;
 st.setItem=(k,v)=>{if(k===keys.backupKey)throw quota;write(k,v);};
 saveGame(st,building('Fresh'),now+1,keys);
 assert.equal(decodeSave(st.getItem(keys.saveKey)).state.characters[0].name,'Fresh');
 assert.equal(st.getItem(keys.backupKey),backup);
});
test('read the confirmed newer cloud checkpoint in memory when a full browser cannot cache it',()=>{
 const old=raw(building('Old'));
 const st=storageFor({[keys.saveKey]:old});
 st.setItem=()=>{throw new Error('memory fallback must not write any local key');};
 const remote=encodeSave(building('Cloud New'),now+5);
 const got=cloudLoadWithoutBrowserWrite(st,keys,remote,quota,now+7);
 assert.equal(got.state.characters[0].name,'Cloud New'); assert.equal(got.elapsed,.002);
 assert.equal(got.divergent,false); assert.equal(st.getItem(keys.saveKey),old);
});
test('a verified newer local checkpoint is not ignored, and other errors are not treated as quota',()=>{
 const local=encodeSave(building('Local New'),now+5),remote=raw(building('Cloud Old'));
 const st=storageFor({[keys.backupKey]:local}); const got=cloudLoadWithoutBrowserWrite(st,keys,remote,quota,now+10);
 assert.equal(got.state.characters[0].name,'Local New');assert.equal(got.divergent,true);
 assert.throws(()=>cloudLoadWithoutBrowserWrite(st,keys,remote,new Error('unexpected')),/unexpected/);
 assert.throws(()=>cloudLoadWithoutBrowserWrite(st,keys,' '.repeat(MAX_SAVE_CHARACTERS+1),quota));
});
test('save exit diagnoses quota, oversized payload and validation separately',()=>{
 assert.match(exitSaveMessage({reason:'local-full'}),/storage is full/);
 assert.match(exitSaveMessage({reason:'snapshot-too-large'}),/exceeds the save size limit/);
 assert.match(exitSaveMessage({reason:'snapshot-invalid'}),/failed validation/);
});
