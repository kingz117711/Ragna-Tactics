const CHANNEL = 'ragna-tavern-roster-v1';
export function tavernRoster(characters) {
  return (Array.isArray(characters) ? characters : []).slice(0, 64).map((record,i) => ({
    id: `guest-${i+1}`,
    name:String(record?.name ?? 'Adventurer').slice(0,64),
    job:String(record?.job ?? 'novice').slice(0,48),
    sex: record?.sex === 'f' ? 'f' : 'm',
  }));
}

export function createTavern(view,getCharacters,{onWardrobe}={}) {
  view.setAttribute('role','region');
  view.setAttribute('aria-labelledby','private-tavern-title');
  view.innerHTML=`<div data-tavern-frame></div>
    <header><h2 id="private-tavern-title">Tavern</h2><div class="tavern-tools"><button type="button" data-tavern-wardrobe hidden>Wardrobe</button><button type="button" data-tavern-exit>Back to field</button></div></header>
    <p data-tavern-status role="status">Opening the Tavern…</p>`;
  const slot=view.querySelector('[data-tavern-frame]');
  const status=view.querySelector('[data-tavern-status]');
  const exit=view.querySelector('[data-tavern-exit]');
  const wardrobe=view.querySelector('[data-tavern-wardrobe]');
  wardrobe.hidden=typeof onWardrobe!=='function';
  wardrobe.addEventListener('click',()=>{if(!view.hidden)onWardrobe?.();});
  let opener, iframe, timer;
  function close({restoreFocus=true}={}){
    if(view.hidden)return;
    clearTimeout(timer);view.hidden=true;
    document.body.classList.remove('tavern-map-open');
    slot.replaceChildren();iframe=null;
    opener?.removeAttribute('aria-current');
    if(restoreFocus&&opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
  }
  window.addEventListener('message',ev=>{
    if(view.hidden||!iframe||ev.source!==iframe.contentWindow||ev.origin!=='null'||ev.data?.channel!==CHANNEL)return;
    if(ev.data.type==='ready'){
      iframe.contentWindow.postMessage({channel:CHANNEL,type:'roster',guests:tavernRoster(getCharacters())},'*');
    } else if(ev.data.type==='roster-applied'){
      clearTimeout(timer);status.hidden=true;iframe.inert=false;
    }
  });
  exit.addEventListener('click',()=>close());
  return {
    get open(){return !view.hidden;},
    close,
    show(trigger){
      if(!view.hidden)return;
      opener=trigger;
      opener?.setAttribute('aria-current','location');
      status.hidden=false;status.textContent='Opening the Tavern…';
      iframe=document.createElement('iframe');
      iframe.title='Tavern map';
      iframe.setAttribute('sandbox','allow-scripts');
      iframe.referrerPolicy='no-referrer';
      iframe.inert=true;
      iframe.src='/assets/tavern-37ce29448945/map-v1.html?viewport=2';
      view.hidden=false;
      document.body.classList.add('tavern-map-open');
      slot.replaceChildren(iframe);exit.focus({preventScroll:true});
      timer=setTimeout(()=>{status.textContent='The Tavern did not load. Go back to the field and try again.';},20000);
    },
  };
}
