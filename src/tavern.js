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

export function createTavern(view,getCharacters,{onWardrobe,getManage,onStore,onRecall,onDismiss,onHire}={}) {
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
  const manage=document.createElement('div');
  manage.className='tavern-manage';
  manage.hidden=true;
  controls.append(manage);
  let sentManage=null;
  // Roster management: rest stored adventurers, recall or dismiss guests, and
  // hire a fresh Lv.1 Novice. Every action goes through the game's issue()
  // command path so admission guards and persistence apply unchanged.
  function syncManage(){
    const m=typeof getManage==='function'?getManage():null;
    if(!m){manage.hidden=true;return;}
    const sig=JSON.stringify([m.active,m.guests,m.canManage,m.recruitCost,m.zeny,m.activeCount,m.rosterMax]);
    if(sig===sentManage)return;
    sentManage=sig;
    manage.hidden=false;
    manage.replaceChildren();
    const head=(text)=>{const el=document.createElement('strong');el.textContent=text;return el;};
    const row=(labelText,buttonText,disabled,title,onClick)=>{
      const row=document.createElement('div');row.className='tavern-manage-row';
      const label=document.createElement('span');label.textContent=labelText;
      const button=document.createElement('button');button.type='button';button.textContent=buttonText;
      button.disabled=Boolean(disabled);if(title)button.title=title;
      button.addEventListener('click',onClick);
      row.append(label,button);return row;
    };
    manage.append(head(`Active roster ${m.activeCount}/${m.rosterMax}`));
    const activeList=document.createElement('div');activeList.className='tavern-manage-list';
    const guestsFull=m.guests.length>=10;
    for(const c of m.active){
      activeList.append(row(`${c.name} · Lv.${c.level} ${c.job}`,'Rest at Tavern',
        !m.canManage||m.activeCount<2||guestsFull,
        !m.canManage?'Connect to a compatible game session.':m.activeCount<2?'At least one adventurer must stay with you.':guestsFull?'The Tavern is full. Dismiss a guest to make room.':'',
        ()=>onStore?.(c.id)));
    }
    manage.append(activeList);
    if(m.guests.length){
      manage.append(head(`Resting at the Tavern ${m.guests.length}/10`));
      const guestList=document.createElement('div');guestList.className='tavern-manage-list';
      for(const g of m.guests){
        const wrap=document.createElement('div');wrap.className='tavern-manage-row';
        const label=document.createElement('span');label.textContent=`${g.name} · Lv.${g.level} ${g.job}`;
        const actions=document.createElement('span');actions.className='tavern-manage-actions';
        const recall=document.createElement('button');recall.type='button';recall.textContent='Rejoin';
        recall.disabled=!m.canManage||m.activeCount>=m.rosterMax;
        recall.title=!m.canManage?'Connect to a compatible game session.':m.activeCount>=m.rosterMax?'No roster slot is open. Rest an adventurer first.':'';
        recall.addEventListener('click',()=>onRecall?.(g.id));
        const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='Dismiss';
        dismiss.disabled=!m.canManage;
        dismiss.title=!m.canManage?'Connect to a compatible game session.':'';
        dismiss.addEventListener('click',()=>{
          if(window.confirm(`Dismiss ${g.name} for good? Their progress will be lost.`))onDismiss?.(g.id);
        });
        actions.append(recall,dismiss);
        wrap.append(label,actions);
        guestList.append(wrap);
      }
      manage.append(guestList);
    }
    const hire=document.createElement('button');hire.type='button';hire.className='tavern-hire';
    hire.textContent=m.recruitCost?`Hire a Novice — ${m.recruitCost} Zeny`:'Hire a Novice — free';
    hire.disabled=!m.canManage||m.activeCount>=m.rosterMax||m.zeny<m.recruitCost;
    hire.title=!m.canManage?'Connect to a compatible game session.':m.activeCount>=m.rosterMax?'Complete milestones to unlock another roster slot.':m.zeny<m.recruitCost?`You need ${m.recruitCost} Zeny. You have ${m.zeny}.`:'A fresh Lv. 1 Novice joins your active roster.';
    hire.addEventListener('click',()=>onHire?.());
    manage.append(hire);
  }
  function setPickerStatus(){
    pickerStatus.textContent=picker.value?'Controlling '+picker.selectedOptions[0].textContent+'.'
      :picker.options.length>1?'Choose an adventurer to control.':'No adventurers in the Tavern.';
  }
  function resetPicker(){
    picker.replaceChildren(new Option('Spectate / choose adventurer',''));
    picker.disabled=true;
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
    const guests=tavernRoster(getCharacters(),guestId);
    const signature=JSON.stringify(guests);
    if(signature===sentRoster)return;
    sentRoster=signature;
    const options=guests.map(g=>[g.id,g.name+(hasNativeTavernBody(g.job,g.sex)?'':' (Outfit not fitted)')]), choices=JSON.stringify(options);
    if(choices!==guestOptions){
      guestOptions=choices;
      const current=picker.value;
      picker.replaceChildren(new Option('Spectate / choose adventurer',''),
        ...options.map(([id,name])=>new Option(name,id)));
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
    controls.hidden=true;resetPicker();guestOptions='';sentManage=null;manage.hidden=true;slot.replaceChildren();iframe=null;guestHandles.clear();guestSequence=0;
    opener?.removeAttribute('aria-current');
    if(restoreFocus&&opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
  }
  window.addEventListener('message',ev=>{
    if(view.hidden||!iframe||ev.source!==iframe.contentWindow||ev.origin!=='null'||ev.data?.channel!==CHANNEL)return;
    if(ev.data.type==='ready'){
      ready=true;syncRoster();
      if(!rosterTimer)rosterTimer=setInterval(syncRoster,500);
    } else if(ev.data.type==='roster-applied'){
      clearTimeout(timer);status.hidden=true;iframe.inert=false;picker.disabled=picker.options.length<2;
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
      iframe.src='/assets/tavern-37ce29448945/map-v1.html?viewport=8&costumeBatch=14&nativeLooks=b5d90b81d125e778';
      view.hidden=false;
      document.body.classList.add('tavern-map-open');
      slot.replaceChildren(iframe);exit.focus({preventScroll:true});
      timer=setTimeout(()=>{status.textContent='The Tavern did not load. Go back to the field and try again.';},20000);
    },
  };
}
