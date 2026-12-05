// Static Pages release polling. No account API or database request is involved.
const RELEASE_ID = /^[a-f0-9]{12,64}$/;
const POLL_MS = 90_000;
const WAKE_COOLDOWN_MS = 15_000;
const LATER_MS = 10 * 60_000;
export const validReleaseId = value => typeof value === 'string' && RELEASE_ID.test(value);

export async function fetchRelease(path, {fetcher = globalThis.fetch, timeout = 6000} = {}) {
  const controller = new AbortController();
  const alarm = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetcher(path,{cache:'no-store',credentials:'same-origin',signal:controller.signal});
    if(!response.ok||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))return null;
    const body=await response.json();
    return validReleaseId(body?.revision)?body.revision:null;
  }catch{return null;}
  finally{clearTimeout(alarm);}
}

export function updatedLocation(current, revision) {
  if(!validReleaseId(revision))throw new Error('Invalid release identifier.');
  const url = new URL(current);
  url.searchParams.set('build',revision);
  return url.href;
}

// Only bind once the game is ready. Logout/re-entry can stop the watcher.
export function mountReleasePrompt({revision,banner,saveForUpdate,isReady=()=>true,
  exportSave,prepareLocalReload,readRelease=fetchRelease,navigate=url=>location.replace(url),now=()=>Date.now()}={}) {
  if(!validReleaseId(revision)||!banner)return ()=>{};
  const message=banner.querySelector('[data-release-message]');
  const confirm=banner.querySelector('[data-release-apply]');
  const later=banner.querySelector('[data-release-later]');
  const backup=banner.querySelector('[data-release-export]');
  const localReload=banner.querySelector('[data-release-reload-local]');
  if(!message||!confirm||!later)return ()=>{};
  let stopped=false, checking=false, updating=false, pending=null, dismissedUntil=0, lastCheck=-Infinity;
  const setAvailable=()=>{
    message.textContent='A game update is ready.';
    confirm.textContent='Save & reload';
    if(backup)backup.hidden=true;
    if(localReload)localReload.hidden=true;
    banner.hidden=!pending||now()<dismissedUntil||!isReady();
  };
  const offerBackup=()=>{if(backup&&exportSave)backup.hidden=false;};
  function downloadBackup(){
    if(updating)return;
    if(exportSave?.())message.textContent='Backup download requested. Confirm it finished before leaving. Cloud save is not confirmed.';
  }

  async function check() {
    if(stopped||checking||updating||document.hidden||!isReady()||now()-lastCheck<WAKE_COOLDOWN_MS)return;
    lastCheck=now();checking=true;
    try {
      const next=await readRelease('/release.json');
      if(stopped||!validReleaseId(next))return;
      const differs=next===revision?null:next;
      if(differs!==pending){dismissedUntil=0;pending=differs;setAvailable();}
      else if(banner.hidden)setAvailable();
    }finally{checking=false;}
  }

  function dismiss(){if(updating)return;dismissedUntil=now()+LATER_MS;banner.hidden=true;}
  async function apply(localOnly=false) {
    if(stopped||updating||!pending||!isReady())return;
    if(localOnly&&(!prepareLocalReload||localReload?.hidden))return;
    updating=true;confirm.disabled=true;later.disabled=true;if(backup)backup.disabled=true;if(localReload)localReload.disabled=true;
    message.textContent=localOnly?'Keeping your browser copy before reloading…':'Saving your progress…';
    let navigating=false;
    let unlock=()=>{};
    try{
      // A real account must confirm its cloud checkpoint; preview fixtures
      // write only to their isolated local save. Hold writes/ticks until this
      // transaction either reloads or releases the lock.
      const result=await (localOnly?prepareLocalReload():saveForUpdate());
      unlock=result?.release??unlock;
      if(!result?.ok){
        message.textContent=exitSaveMessage(result);
        confirm.textContent='Retry save & reload';
        offerBackup();
        if(localReload&&prepareLocalReload&&result?.localSaved&&!localOnly){
          localReload.hidden=false;
          message.textContent+=' Reloading from this browser does not upload progress to the cloud.';
        }
        return;
      }
      if(stopped)return;
      // This response clears HTTP caches on browsers that support the header.
      // It never clears cookies, sign-in session data, or any save storage.
      const next=await readRelease('/release-refresh.json?build='+encodeURIComponent(pending));
      if(!validReleaseId(next)){message.textContent=localOnly?'Browser copy kept. Could not confirm the update; try again.':'Progress saved. Could not confirm the update; try again.';return;}
      if(next===revision){pending=null;setAvailable();return;}
      navigating=true;
      navigate(updatedLocation(location.href,next),{loadedLocally:result.loadedLocally===true});
    }catch{
      navigating=false;
      message.textContent='Could not finish the update. No reload was forced.';
      confirm.textContent='Retry save & reload';offerBackup();
    }finally{
      if(!navigating){unlock();updating=false;confirm.disabled=false;later.disabled=false;if(backup)backup.disabled=false;if(localReload)localReload.disabled=false;}
    }
  }

  const saveAndReload=()=>apply(false), reloadLocal=()=>apply(true);
  confirm.addEventListener('click',saveAndReload);later.addEventListener('click',dismiss);backup?.addEventListener('click',downloadBackup);
  localReload?.addEventListener('click',reloadLocal);
  document.addEventListener('visibilitychange',check);
  window.addEventListener('focus',check);window.addEventListener('online',check);
  const timer=setInterval(check,POLL_MS);
  void check();
  return ()=>{
    stopped=true;clearInterval(timer);banner.hidden=true;
    confirm.removeEventListener('click',saveAndReload);later.removeEventListener('click',dismiss);backup?.removeEventListener('click',downloadBackup);
    localReload?.removeEventListener('click',reloadLocal);
    document.removeEventListener('visibilitychange',check);
    window.removeEventListener('focus',check);window.removeEventListener('online',check);
  };
}

export function exitSaveMessage(result) {
  switch(result?.reason) {
    case 'busy': return 'The game is still catching up. Stay here and try again in a moment.';
    case 'local-failed': return 'This browser did not save the latest progress. Download a backup while this tab is still open.';
    case 'conflict': return result.localSaved
      ? 'Saved in this browser. Cloud sync is paused to protect a different checkpoint.'
      : 'Cloud sync is paused because the saves differ, and this browser could not keep the latest progress. Download a backup before leaving.';
    case 'cloud-paused': return result.localSaved
      ? 'Your progress is saved on this device. Could not safely resume cloud saving.'
      : 'Could not safely resume cloud saving, and the browser copy failed. Keep playing or download a backup.';
    case 'local-full': return result.localSaved
      ? 'Your progress is saved on this device. Cloud saving was not confirmed.'
      : 'Browser storage is full and a cloud save has not been confirmed. Download a backup or retry.';
    case 'snapshot-too-large': return 'This checkpoint exceeds the save size limit. Download a backup before leaving.';
    case 'snapshot-invalid': return 'The latest checkpoint failed validation. Download a backup before leaving.';
    case 'pending': return result.localSaved
      ? 'Saved in this browser. Cloud save is still pending. You can retry or download a backup.'
      : 'Cloud save is still pending and there is no new browser copy. Keep playing or download a backup.';
    default: return result?.localSaved
      ? 'Saved in this browser, but the cloud did not confirm. Retry or download a backup.'
      : 'Could not confirm your save. You can retry or download a backup.';
  }
}

// Bound what the player waits for, not the underlying network operation. An
// uncertain write may finish later; the caller serializes/reuses that attempt.
export async function waitForExitStep(action, milliseconds) {
  let alarm;
  try {
    return await Promise.race([
      Promise.resolve().then(action).catch(()=>false),
      new Promise(resolve=>{alarm=setTimeout(()=>resolve(false),milliseconds);}),
    ]);
  }finally{clearTimeout(alarm);}
}
