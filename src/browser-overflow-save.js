// Separate quota pool for large local checkpoints. Plain JSON remains the
// external save format; older browser keys are never erased to make room.
import {decodeSave} from './persistence.js';

const DB='ragna-tactics-local-checkpoints', STORE='checkpoints';
const holdSuffix=':local-exit-hold';
const time=raw=>{try{return decodeSave(raw).savedAt;}catch{return -1;}};
const requestDone=request=>new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
});
function open(factory) {
  return new Promise((resolve,reject)=>{
    if(!factory)return reject(new Error('Local checkpoint storage is unavailable.'));
    const request=factory.open(DB,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Local checkpoint storage is blocked.'));
  });
}
export function createOverflowSaveStore(storage, factory=globalThis.indexedDB) {
  const records=new Map();
  let connection;
  const database=()=>connection??=(open(factory).catch(e=>{connection=null;throw e;}));
  const transaction=async(mode,fn)=>{
    const db=await database();
    const tx=db.transaction(STORE,mode,mode==='readwrite'?{durability:'strict'}:undefined);
    const complete=new Promise((resolve,reject)=>{
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error??new Error('Local checkpoint was not committed.'));
      tx.onerror=()=>reject(tx.error??new Error('Local checkpoint failed.'));
    });
    return (await Promise.all([fn(tx.objectStore(STORE)), complete]))[0];
  };
  const verify=row=>{
    if(!row||typeof row.raw!=='string'||typeof row.held!=='boolean'||time(row.raw)!==row.savedAt||row.savedAt<0)return null;
    return row;
  };
  async function prime(keys) {
    const rows=await transaction('readonly', store=>Promise.all(keys.map(key=>requestDone(store.get(key)))));
    keys.forEach((key,i)=>{const row=verify(rows[i]);if(row)records.set(key,row);else records.delete(key);});
  }
  function getItem(key) {
    const raw=storage.getItem(key);
    if(key.endsWith(holdSuffix))return raw??(records.get(key.slice(0,-holdSuffix.length))?.held?'1':null);
    const row=records.get(key);
    return row&&row.savedAt>=time(raw)?row.raw:raw;
  }
  async function put(key,raw,{held}){
    const savedAt=time(raw);
    if(savedAt<0)throw new Error('Unusable local checkpoint.');
    const row={raw,savedAt,held:Boolean(held)};
    await transaction('readwrite',store=>new Promise((resolve,reject)=>{
      const get=store.get(key);
      get.onerror=()=>reject(get.error);
      get.onsuccess=()=>{
        if(get.result&&get.result.savedAt>savedAt){reject(new Error('A newer local checkpoint already exists.'));return;}
        const put=store.put(row,key);
        put.onsuccess=resolve;
        put.onerror=()=>reject(put.error);
      };
    }));
    // The caller must await this: request success alone isn't a durable write.
    records.set(key,row);
    return row;
  }
  async function clearHeld(key,candidate) {
    if(!candidate?.held)return;
    await transaction('readwrite',store=>new Promise((resolve,reject)=>{
      const get=store.get(key);
      get.onerror=()=>reject(get.error);
      get.onsuccess=()=>{
        if(get.result?.raw!==candidate.raw||!get.result?.held){resolve();return;}
        const write=store.put({...candidate,held:false},key);
        write.onsuccess=resolve;
        write.onerror=()=>reject(write.error);
      };
    }));
    if(records.get(key)?.raw===candidate.raw)records.set(key,{...candidate,held:false});
  }
  const view={getItem,setItem:(...args)=>storage.setItem(...args),removeItem:key=>{
    storage.removeItem(key);
    if(key.endsWith(holdSuffix)){
      const saveKey=key.slice(0,-holdSuffix.length);
      void clearHeld(saveKey,records.get(saveKey)).catch(()=>{});
    }
  }};
  async function remove(key){
    await transaction('readwrite',store=>requestDone(store.delete(key)));
    records.delete(key);
  }
  return {prime,put,view,remove};
}
