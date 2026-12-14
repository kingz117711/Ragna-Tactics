import {JOBS} from './data.js';
import {supportsHairVariant, hairAppearance, accessoryAppearance, FREE_ACCESSORIES} from './wardrobe.js';
import {outfitDye} from './outfit-dyes.js';
import {nativeTavernLookIndex} from './tavern-native-look-catalog.js';

const CHANNEL = 'ragna-tavern-roster-v1';
// These are the exact detached body routes in the fixed seated bank.
const seatedHairJobs=new Set(['novice','swordsman','mage','archer','acolyte','merchant','thief',
  'knight','priest','wizard','blacksmith','hunter','assassin']);
function nativeTavernLook(job,sex) {
  return nativeTavernLookIndex[job+':'+sex]??null;
}
export function hasNativeTavernBody(job,sex) {
  return (sex==='m'||sex==='f')&&(seatedHairJobs.has(job)||Boolean(nativeTavernLook(job,sex)));
}
function tavernAccessoryFits(job,slot,id,sex) {
  const native=nativeTavernLook(job,sex);
  if(native)return native.accessories.includes(id);
  return seatedHairJobs.has(job)&&Boolean(FREE_ACCESSORIES[slot]?.[id]);
}
export function unfittedTavernAccessories(job,appearance,sex) {
  return Object.entries(accessoryAppearance(appearance)).filter(([slot,id])=>!tavernAccessoryFits(job,slot,id,sex))
    .map(([slot,id])=>FREE_ACCESSORIES[slot][id]);
}
function hasCustomHair(hair) {
  return hair.hairStyle!==2||hair.hairDye!==0;
}
function tavernHairFits(job,sex,hair) {
  const native=nativeTavernLook(job,sex);
  if(native)return native.hair.includes(hair.hairStyle+':'+hair.hairDye);
  return seatedHairJobs.has(job)&&supportsHairVariant(JOBS[job]?.native,sex,hair.hairStyle,hair.hairDye);
}
export function unfittedTavernAppearance(job,appearance,sex) {
  const hair=hairAppearance(appearance), pieces=unfittedTavernAccessories(job,appearance,sex);
  const native=nativeTavernLook(job,sex),dye=outfitDye(appearance,JOBS[job]?.native);
  if(native&&dye&&!native.dyes.includes(dye))pieces.unshift('Outfit dye');
  return hasCustomHair(hair)&&!tavernHairFits(job,sex,hair)?['Custom hair',...pieces]:pieces;
}
export function tavernRoster(characters,guestId=(_,i)=>'guest-'+(i+1)) {
  return (Array.isArray(characters) ? characters : []).slice(0, 64).map((record,i) => {
    const native=JOBS[record?.job]?.native, sex=record?.sex === 'f' ? 'f' : 'm';
    const dye=outfitDye(record?.appearance,native);
    const hair=hairAppearance(record?.appearance);
    const nativeLook=nativeTavernLook(record?.job,sex);
    const seatedHair=hasCustomHair(hair)&&tavernHairFits(record?.job,sex,hair);
    const accessories=Object.entries(accessoryAppearance(record?.appearance))
      .filter(([slot,id])=>tavernAccessoryFits(record?.job,slot,id,sex)).map(([,id])=>id);
    return {
      id: guestId(record,i),
      name:String(record?.name ?? 'Adventurer').slice(0,64),
      job:String(record?.job ?? 'novice').slice(0,48),
      sex,
      // Send validated IDs, not appearance, equipment, or save data.
      ...(seatedHair?hair:{}),
      ...(accessories.length?{accessories}:{}),
      ...(dye&&(!nativeLook||nativeLook.dyes.includes(dye))?{outfitDye:dye}:{}),
    };
  });
}

export function createTavern(view,getCharacters,{onWardrobe,getResting,getManage,onStore,onRecall,onDismiss,onHire}={}) {
  view.setAttribute('role','region');
  view.setAttribute('aria-labelledby','private-tavern-title');
  view.innerHTML=`<div data-tavern-frame></div>
    <header><h2 id="private-tavern-title">Tavern</h2><div class="tavern-tools"><button type="button" data-tavern-wardrobe hidden>Wardrobe</button><button type="button" data-tavern-exit>Back to field</button></div></header>
    <p data-tavern-status role="status">Opening the Tavern…</p>`;
  const slot=view.querySelector('[data-tavern-frame]');
  const status=view.querySelector('[data-tavern-status]');
  const exit=view.querySelector('[data-tavern-exit]');
  const wardrobe=view.querySelector('[data-tavern-wardrobe]');
  const rosterPanel=document.querySelector('.roster-panel')??view;
  const controls=document.createElement('section');
  controls.className='tavern-roster-controls';
  controls.hidden=true;
  controls.innerHTML='<label for="tavern-control"><span>Private Tavern</span><strong>Adventurer roster</strong></label>'
    +'<select id="tavern-control" aria-describedby="tavern-control-status" disabled></select>'
    +'<p id="tavern-control-status" role="status">Choose an adventurer to control.</p>';
  rosterPanel.append(controls);
  const picker=controls.querySelector('select'), pickerStatus=controls.querySelector('p');
  const manage=document.createElement('details');
  manage.className='tavern-manage';
  manage.hidden=true;
  manage.innerHTML='<summary>Manage roster</summary><div class="tavern-manage-body" role="region" aria-label="Tavern roster management" tabindex="0"></div>';
  const manageSummary=manage.querySelector('summary'), manageBody=manage.querySelector('.tavern-manage-body');
  controls.append(manage);
  manage.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!manage.open)return;
    event.stopPropagation();
    manage.open=false;
    manageSummary.focus();
  });
  let sentManage=null;
  function syncManage(){
    const m=typeof getManage==='function'?getManage():null;
    if(!m){manage.hidden=true;sentManage=null;return;}
    manage.hidden=false;
    const sig=JSON.stringify([m.active,m.guests,m.canManage,m.activeCount,m.rosterMax]);
    if(sig===sentManage)return;
    sentManage=sig;
    const focused=manageBody.contains(document.activeElement);
    const focusKey=focused?document.activeElement.dataset.tavernAction:null;
    const top=manageBody.scrollTop;
    const fragment=document.createDocumentFragment();
    const head=text=>{const el=document.createElement('strong');el.textContent=text;return el;};
    const list=()=>{const el=document.createElement('div');el.className='tavern-manage-list';return el;};
    const button=(text,c,disabled,action,click)=>{
      const el=document.createElement('button');el.type='button';el.textContent=text;
      el.dataset.tavernAction=action+':'+(c?.id??'');
      if(c)el.setAttribute('aria-label',text+': '+c.name);
      el.disabled=Boolean(disabled);
      el.addEventListener('click',()=>{
        if(click()!==false)syncRoster();
      });
      return el;
    };
    const row=(c,actions,reason)=>{
      const el=document.createElement('div');el.className='tavern-manage-row';
      const label=document.createElement('div');label.className='tavern-manage-label';
      const name=document.createElement('span');name.textContent=c.name;
      const job=document.createElement('small');job.textContent='Lv. '+c.level+' '+(JOBS[c.job]?.name??c.job);
      label.append(name,job);
      const tools=document.createElement('div');tools.className='tavern-manage-actions';tools.append(...actions);
      el.append(label,tools);
      if(reason){const hint=document.createElement('small');hint.className='tavern-manage-hint';hint.textContent=reason;el.append(hint);}
      return el;
    };
    const locked=!m.canManage?'Connect to a compatible game session.':'';
    fragment.append(head(`Active roster ${m.activeCount}/${m.rosterMax}`));
    const activeList=list(),guestsFull=m.guests.length>=10;
    const activeRestriction=locked||(guestsFull?'The Tavern is full.':m.activeCount<2?'Keep at least one adventurer active.':'');
    for(const c of m.active){
      const reason=activeRestriction||(c.canRest===false?(c.restReason||'Return this adventurer to camp first.'):'');
      activeList.append(row(c,[button('Rest at Tavern',c,reason,'store',()=>onStore?.(c.id))],activeRestriction?'':reason));
    }
    fragment.append(activeList);
    if(activeRestriction){const hint=document.createElement('small');hint.className='tavern-manage-hint';hint.textContent=activeRestriction;fragment.append(hint);}
    fragment.append(head(`Resting at the Tavern ${m.guests.length}/10`));
    if(m.guests.length){
      const guestList=list();
      for(const g of m.guests){
        const recall=button('Rejoin',g,locked||m.activeCount>=m.rosterMax,'recall',()=>onRecall?.(g.id));
        const dismiss=button('Dismiss',g,locked||g.dismissReason,'dismiss',()=>{
          if(!window.confirm(`Dismiss ${g.name} permanently? Their progress cannot be recovered. Equipment and unused supplies will return to your bag.`))return false;
          return onDismiss?.(g.id);
        });
        guestList.append(row(g,[recall,dismiss],g.dismissReason));
      }
      fragment.append(guestList);
    }else{
      const empty=document.createElement('small');empty.className='tavern-manage-hint';
      empty.textContent='Resting adventurers stay in this room until they rejoin.';fragment.append(empty);
    }
    const hire=button('Hire a Novice',null,locked||m.activeCount>=m.rosterMax,'hire',()=>onHire?.());
    hire.className='tavern-hire';
    fragment.append(hire);
    if(!locked&&m.activeCount>=m.rosterMax){const hint=document.createElement('small');hint.className='tavern-manage-hint';hint.textContent='Free an active slot to rejoin or hire an adventurer.';fragment.append(hint);}
    manageBody.replaceChildren(fragment);
    if(focused){
      const restore=[...manageBody.querySelectorAll('button')].find(b=>b.dataset.tavernAction===focusKey&&!b.disabled);
      (restore??manageBody).focus({preventScroll:true});
    }
    manageBody.scrollTop=top;
  }
  function setPickerStatus(){
    const resting=picker.selectedOptions[0]?.parentElement?.label==='Resting adventurers';
    wardrobe.disabled=Boolean(resting);
    wardrobe.title=resting?'Rejoin the active roster to change this adventurer’s outfit.':'';
    pickerStatus.textContent=picker.value?'Controlling '+picker.selectedOptions[0].textContent+(resting?' · Tavern only':'.')
      :picker.options.length>1?'Choose an adventurer to control.':'No adventurers in the Tavern.';
  }
  function resetPicker(){
    picker.replaceChildren(new Option('Spectate / choose adventurer',''));
    picker.disabled=true;
    wardrobe.disabled=false;wardrobe.title='';
    pickerStatus.textContent='Opening the Tavern.';
  }
  picker.addEventListener('change',()=>{
    if(!iframe||view.hidden||picker.disabled)return;
    iframe.contentWindow?.postMessage({channel:CHANNEL,type:'control',id:picker.value||null},'*');
    setPickerStatus();
  });
  wardrobe.hidden=typeof onWardrobe!=='function';
  wardrobe.addEventListener('click',()=>{
    if(view.hidden)return;
    const controlled = picker.value && getCharacters()?.find(c=>guestHandles.get(c.id)===picker.value);
    if(picker.value&&!controlled)return;
    onWardrobe?.({preferred:controlled?.id,tavernLimit:unfittedTavernAppearance});
  });
  let opener, iframe, timer, rosterTimer, sentRoster, ready=false, guestOptions='', guestSequence=0;
  const guestHandles=new Map();
  function guestId(record,index){
    const key=typeof record?.id==='string'||typeof record?.id==='number'?record.id:'index:'+index;
    if(!guestHandles.has(key))guestHandles.set(key,'guest-'+(++guestSequence));
    return guestHandles.get(key);
  }
  function syncRoster(){
    if(view.hidden)return;
    syncManage();
    if(!iframe||!ready)return;
    const active=getCharacters()??[];
    const resting=getResting?.()??[];
    const restingIds=new Set(resting.map(c=>c.id));
    const roster=[...active,...resting];
    const guests=tavernRoster(roster,guestId).map((record,i)=>
      restingIds.has(roster[i].id)?{...record,resting:true}:record);
    const signature=JSON.stringify(guests);
    if(signature===sentRoster)return;
    sentRoster=signature;
    const options=guests.map(g=>[g.id,g.name+(hasNativeTavernBody(g.job,g.sex)?'':' (Outfit not fitted)'),Boolean(g.resting)]), choices=JSON.stringify(options);
    if(choices!==guestOptions){
      guestOptions=choices;
      const current=picker.value;
      const activeGroup=document.createElement('optgroup'),restingGroup=document.createElement('optgroup');
      activeGroup.label='Active adventurers';restingGroup.label='Resting adventurers';
      for(const [id,name,resting] of options)(resting?restingGroup:activeGroup).append(new Option(name,id));
      picker.replaceChildren(new Option('Spectate / choose adventurer',''),
        ...[activeGroup,restingGroup].filter(group=>group.children.length));
      if(guests.some(g=>g.id===current))picker.value=current;
    }
    picker.disabled=iframe.inert||!guests.length;
    setPickerStatus();
    iframe.contentWindow?.postMessage({channel:CHANNEL,type:'roster',guests},'*');
  }
  function close({restoreFocus=true}={}){
    if(view.hidden)return;
    clearTimeout(timer);clearInterval(rosterTimer);rosterTimer=null;sentRoster=null;ready=false;view.hidden=true;
    document.body.classList.remove('tavern-map-open');
    controls.hidden=true;resetPicker();guestOptions='';sentManage=null;manage.hidden=true;manage.open=false;slot.replaceChildren();iframe=null;guestHandles.clear();guestSequence=0;
    opener?.removeAttribute('aria-current');
    if(restoreFocus){
      const available=button=>{
        if(!button?.isConnected||button.hidden||button.disabled||getComputedStyle(button).visibility!=='visible')return false;
        const {left,right,top,bottom,width,height}=button.getBoundingClientRect();
        return width>0&&height>0&&right>0&&bottom>0&&left<innerWidth&&top<innerHeight;
      };
      // Rotating a phone or resizing the browser can switch Tavern entry points.
      const target=available(opener)?opener:[...document.querySelectorAll('[data-action="open-tavern"],#sidebar-toggle')].find(available);
      target?.focus({preventScroll:true});
    }
    opener=null;
  }
  window.addEventListener('message',ev=>{
    if(view.hidden||!iframe||ev.source!==iframe.contentWindow||ev.origin!=='null'||ev.data?.channel!==CHANNEL)return;
    if(ev.data.type==='ready'){
      sentRoster=null;ready=true;syncRoster();
      if(!rosterTimer)rosterTimer=setInterval(syncRoster,500);
    } else if(ev.data.type==='roster-applied'){
      clearTimeout(timer);status.hidden=true;iframe.inert=false;picker.disabled=picker.options.length<2;
      if(picker.value)picker.dispatchEvent(new Event('change'));
    } else if(ev.data.type==='select'&&typeof ev.data.id==='string'&&!picker.disabled){
      if(!Array.from(picker.options).some(o=>o.value===ev.data.id&&o.value))return;
      picker.value=ev.data.id;
      picker.dispatchEvent(new Event('change'));
    } else if(ev.data.type==='exit')close();
  });
  exit.addEventListener('click',()=>close());
  return {
    get open(){return !view.hidden;},
    close,
    refreshRoster:syncRoster,
    show(trigger){
      if(!view.hidden)return;
      opener=trigger;
      opener?.setAttribute('aria-current','location');
      status.hidden=false;status.textContent='Opening the Tavern…';
      resetPicker();controls.hidden=false;syncManage();
      iframe=document.createElement('iframe');
      iframe.title='Tavern map';
      iframe.setAttribute('sandbox','allow-scripts');
      iframe.referrerPolicy='no-referrer';
      iframe.inert=true;
      iframe.src='/assets/tavern-37ce29448945/map-v1.html?viewport=8&costumeBatch=14&nativeLooks=b5d90b81d125e778&hearthRoster=3';
      view.hidden=false;
      document.body.classList.add('tavern-map-open');
      slot.replaceChildren(iframe);exit.focus({preventScroll:true});
      timer=setTimeout(()=>{status.textContent='The Tavern did not load. Go back to the field and try again.';},20000);
    },
  };
}
