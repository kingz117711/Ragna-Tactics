const CHANNEL = 'ragna-tavern-roster-v1';
export function tavernRoster(characters) {
  return (Array.isArray(characters) ? characters : []).slice(0, 64).map((record,i) => ({
    id: `guest-${i+1}`,
    name:String(record?.name ?? 'Adventurer').slice(0,64),
    job:String(record?.job ?? 'novice').slice(0,48),
    sex: record?.sex === 'f' ? 'f' : 'm',
  }));
}

export function createTavern(getCharacters,{onWardrobe}={}) {
  const dialog=document.createElement('dialog');
  dialog.className='private-tavern';
  dialog.setAttribute('aria-labelledby','private-tavern-title');
  dialog.innerHTML=`<header><h2 id="private-tavern-title">Private Tavern</h2><div class="tavern-tools"><button type="button" data-tavern-wardrobe hidden>Wardrobe</button><button type="button" data-tavern-exit>Back to map</button></div></header>
    <p data-tavern-status role="status">Opening the private room…</p><div data-tavern-frame></div>`;
  document.body.append(dialog);
  const slot=dialog.querySelector('[data-tavern-frame]');
  const status=dialog.querySelector('[data-tavern-status]');
  const exit=dialog.querySelector('[data-tavern-exit]');
  const wardrobe=dialog.querySelector('[data-tavern-wardrobe]');
  wardrobe.hidden=typeof onWardrobe!=='function';
  wardrobe.addEventListener('click',()=>{if(dialog.open)onWardrobe?.();});
  let opener, iframe, timer;
  window.addEventListener('message',ev=>{
    if (!dialog.open||!iframe||ev.source!==iframe.contentWindow||ev.origin!=='null'||ev.data?.channel!==CHANNEL)return;
    if(ev.data.type==='ready'){
      iframe.contentWindow.postMessage({channel:CHANNEL,type:'roster',guests:tavernRoster(getCharacters())},'*');
    } else if(ev.data.type==='roster-applied'){
      clearTimeout(timer); status.hidden=true;iframe.inert=false;
    } else if(ev.data.type==='exit') dialog.close();
  });
  exit.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    clearTimeout(timer);slot.replaceChildren();iframe=null;
    if(opener?.isConnected)opener.focus({preventScroll:true});
  });
  return {
    get open(){return dialog.open;},
    close(){if(dialog.open)dialog.close();},
    show(trigger){
      if(dialog.open)return;
      opener=trigger;
      status.hidden=false; status.textContent='Opening the private room…';
      iframe=document.createElement('iframe');
      iframe.title='Eden Guild Quarters';
      iframe.setAttribute('sandbox','allow-scripts');
      iframe.referrerPolicy='no-referrer';
      iframe.inert=true;
      iframe.src='/assets/tavern-37ce29448945/room.html';
      slot.replaceChildren(iframe);
      dialog.showModal();exit.focus();
      timer=setTimeout(()=>{status.textContent='The private room could not load. Return to the map and reopen it.';},20000);
    },
  };
}
