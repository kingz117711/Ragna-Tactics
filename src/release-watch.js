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
  readRelease=fetchRelease,navigate=url=>location.replace(url),now=()=>Date.now()}={}) {
  if(!validReleaseId(revision)||!banner)return ()=>{};
  const message=banner.querySelector('[data-release-message]');
  const confirm=banner.querySelector('[data-release-apply]');
  const later=banner.querySelector('[data-release-later]');
  if(!message||!confirm||!later)return ()=>{};
  let stopped=false, checking=false, updating=false, pending=null, dismissedUntil=0, lastCheck=-Infinity;
  const setAvailable=()=>{message.textContent='A game update is ready.';banner.hidden=!pending||now()<dismissedUntil||!isReady();};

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
  async function apply() {
    if(stopped||updating||!pending||!isReady())return;
    updating=true;confirm.disabled=true;later.disabled=true;
    message.textContent='Saving your progress…';
    let navigating=false;
    let unlock=()=>{};
    try{
      // A real account must confirm its cloud checkpoint; preview fixtures
      // write only to their isolated local save. Hold writes/ticks until this
      // transaction either reloads or releases the lock.
      const result=await saveForUpdate();
      unlock=result?.release??unlock;
      if(!result?.ok){message.textContent='Could not confirm your save. Stay here and try again.';return;}
      if(stopped)return;
      // This response clears HTTP caches on browsers that support the header.
      // It never clears cookies, sign-in session data, or any save storage.
      const next=await readRelease('/release-refresh.json?build='+encodeURIComponent(pending));
      if(!validReleaseId(next)){message.textContent='Progress saved. Could not confirm the update; try again.';return;}
      if(next===revision){pending=null;setAvailable();return;}
      navigating=true;
      navigate(updatedLocation(location.href,next));
    }catch{
      navigating=false;
      message.textContent='Could not finish the update. Stay here and try again.';
    }finally{
      if(!navigating){unlock();updating=false;confirm.disabled=false;later.disabled=false;}
    }
  }

  confirm.addEventListener('click',apply);later.addEventListener('click',dismiss);
  document.addEventListener('visibilitychange',check);
  window.addEventListener('focus',check);window.addEventListener('online',check);
  const timer=setInterval(check,POLL_MS);
  void check();
  return ()=>{
    stopped=true;clearInterval(timer);banner.hidden=true;
    confirm.removeEventListener('click',apply);later.removeEventListener('click',dismiss);
    document.removeEventListener('visibilitychange',check);
    window.removeEventListener('focus',check);window.removeEventListener('online',check);
  };
}
