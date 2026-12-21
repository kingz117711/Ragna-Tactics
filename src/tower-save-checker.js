// Keep heavy validation of the server-confirmed snapshot off the animation
// thread. No writes, credentials, or player-state mutations in the worker.
export function createTowerSaveChecker(url,{WorkerType=globalThis.Worker,timeout=8000}={}){
  let worker=null,waiter=null,serial=0,disabled=false;
  function finish(value){
    const pending=waiter;
    if(!pending)return;
    waiter=null;clearTimeout(pending.timer);pending.resolve(value);
  }
  function close(){
    disabled=true;finish(null);worker?.terminate();worker=null;
  }
  function warm(){
    if(disabled||worker||!WorkerType)return;
    try{
      worker=new WorkerType(url,{type:'module'});
      worker.onmessage=({data})=>{
        if(data?.towerSnapshotResult!==waiter?.id)return;
        if(data?.verified?.state&&Number.isFinite(data.verified.savedAt))finish(data.verified);
        else finish(null); // The caller still runs the identical local validator.
      };
      worker.onerror=e=>{e.preventDefault?.();close();};
      worker.onmessageerror=close;
    }catch{close();}
  }
  return Object.freeze({
    warm,close,
    check(raw,flags,now){
      warm();
      if(!worker||disabled||waiter)return Promise.resolve(null);
      return new Promise(resolve=>{
        const id=++serial;
        waiter={id,resolve,timer:setTimeout(close,timeout)};
        try{worker.postMessage({...flags,mode:'tower-snapshot',requestId:id,raw,now});}
        catch{close();}
      });
    }
  });
}
