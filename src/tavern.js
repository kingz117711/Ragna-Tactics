import {JOBS} from './data.js';
import {supportsHairVariant, hairAppearance} from './wardrobe.js';
import {outfitDye} from './outfit-dyes.js';

const CHANNEL = 'ragna-tavern-roster-v1';
// These are the exact detached body routes in the fixed seated bank.
const seatedHairJobs=new Set(['novice','swordsman','mage','archer','acolyte','merchant','thief',
  'knight','priest','wizard','blacksmith','hunter','assassin']);
export function tavernRoster(characters) {
  return (Array.isArray(characters) ? characters : []).slice(0, 64).map((record,i) => {
    const native=JOBS[record?.job]?.native, sex=record?.sex === 'f' ? 'f' : 'm';
    const dye=outfitDye(record?.appearance,native);
    const hair=hairAppearance(record?.appearance);
    const seatedHair=seatedHairJobs.has(record?.job)&&(hair.hairStyle!==2||hair.hairDye!==0)
      && supportsHairVariant(native,sex,hair.hairStyle,hair.hairDye);
    return {
      id: `guest-${i+1}`,
      name:String(record?.name ?? 'Adventurer').slice(0,64),
      job:String(record?.job ?? 'novice').slice(0,48),
      sex,
      // Send validated IDs, not appearance, equipment, or save data.
      ...(seatedHair?hair:{}),
      ...(dye?{outfitDye:dye}:{}),
    };
  });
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
  let opener, iframe, timer, rosterTimer, sentRoster;
  function syncRoster(){
    if(!iframe||view.hidden)return;
    const guests=tavernRoster(getCharacters());
    const signature=JSON.stringify(guests);
    if(signature===sentRoster)return;
    sentRoster=signature;
    iframe.contentWindow?.postMessage({channel:CHANNEL,type:'roster',guests},'*');
  }
  function close({restoreFocus=true}={}){
    if(view.hidden)return;
    clearTimeout(timer);clearInterval(rosterTimer);rosterTimer=null;sentRoster=null;view.hidden=true;
    document.body.classList.remove('tavern-map-open');
    slot.replaceChildren();iframe=null;
    opener?.removeAttribute('aria-current');
    if(restoreFocus&&opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
  }
  window.addEventListener('message',ev=>{
    if(view.hidden||!iframe||ev.source!==iframe.contentWindow||ev.origin!=='null'||ev.data?.channel!==CHANNEL)return;
    if(ev.data.type==='ready'){
      syncRoster();
      if(!rosterTimer)rosterTimer=setInterval(syncRoster,500);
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
      iframe.src='/assets/tavern-37ce29448945/map-v1.html?viewport=5';
      view.hidden=false;
      document.body.classList.add('tavern-map-open');
      slot.replaceChildren(iframe);exit.focus({preventScroll:true});
      timer=setTimeout(()=>{status.textContent='The Tavern did not load. Go back to the field and try again.';},20000);
    },
  };
}
