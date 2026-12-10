import { SKILLS } from './data.js';
import { SUPPLY_CATALOG } from './travel-supplies.js';
import { activeFieldBuffs } from './sim.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const percent = n => Number((100*n).toFixed(1))+'%';
const remainingText = remaining => {
  const seconds=Math.ceil(remaining);
  return (seconds>=60?`${Math.floor(seconds/60)}m ${seconds%60}s`:`${seconds}s`)+' remaining';
};
const supplyDescription = product => {
  if(product.effect==='haste')return '+12% attack speed bonus (up to your ASPD cap).';
  if(product.effect==='move')return '+25% movement speed.';
  if(product.element)return `Changes weapon attacks to ${product.element} element.`;
  return '';
};
function effectDescription(buff, def) {
  const {id,attack,shieldHits,shieldHp,haste,defense,dex,fraction,bonus,reduction,discount,charges,speed}=buff;
  const bits=[];
  if (attack>0) bits.push('+'+percent(attack)+(id==='unlimit'?' bow skill damage':' physical ATK'));
  if (id==='unlimit') bits.push('−30% DEF');
  if (shieldHits>0) bits.push(`${shieldHits} shield hit${shieldHits===1?'':'s'} left · ${Math.ceil(shieldHp)} absorption remaining`);
  if (haste>0) bits.push('+'+percent(haste)+' movement and attack speed');
  if (defense>0) bits.push('+'+percent(defense)+' stat DEF');
  if (dex>0) bits.push('+'+dex+' DEX');
  if (fraction>0) bits.push(percent(fraction)+' damage redirected to your guardian');
  if (speed>0) bits.push('+'+percent(speed)+' movement speed');
  if (reduction>0 && ['magic_strings','ninja_sixteenth_night'].includes(id))bits.push('−'+percent(reduction)+' cast time');
  if (reduction>0 && id==='full_chemical_protection')bits.push('−'+percent(reduction)+' ranged damage taken');
  if (charges>0) bits.push(id==='sre_soul_collection'?`${charges} Soul Energy`:id==='sr_rising_dragon'?`${charges} spirit spheres`:`${charges} charge${charges===1?'':'s'} left`);
  if (bonus>0 && ['moonlight_serenade','mystical_amplification'].includes(id)) bits.push('+'+percent(bonus)+' magic ATK');
  if (discount>0 && id!=='performer_encore') bits.push('−'+percent(discount)+' SP cost for affected skills');
  return bits.length?bits.join(' · ')+(charges>0&&def?.desc?' · '+def.desc:'.'):def?.desc||'';
}

export function fieldBuffReadout(buff,{skillIcon, provisionIcon}) {
  const {id,kind,remaining}=buff;
  const def=kind==='supply'?SUPPLY_CATALOG[id]:SKILLS[id];
  return {
    id, time:remainingText(remaining),
    name:def?.name??'Attack boost',
    description:kind==='supply'?supplyDescription(def):effectDescription(buff,def),
    icon:kind==='supply'?provisionIcon(def):def?skillIcon(id):'ATK',
  };
}

export function mountActiveBuffHud(root, icons) {
  let signature='', rows=new Map(), hovered=null, focused=null, pinned=null, described=null;
  const keyOf = node => node?.closest?.('[data-active-buff]')?.dataset.activeBuff ?? null;
  const panel=document.createElement('div');
  panel.className='active-buff-tip';
  panel.id='active-buff-tip';
  panel.hidden=true;
  panel.setAttribute('role','tooltip');
  const list=document.createElement('div');
  list.className='active-buff-rows';
  root.append(list,panel);
  function refreshTip() {
    const key=pinned??hovered??focused;
    const row=rows.get(key);
    if(described?.dataset.activeBuff!==key||!row){
      described?.removeAttribute('aria-describedby');
      described=row?[...list.querySelectorAll('[data-active-buff]')].find(button=>button.dataset.activeBuff===key):null;
      described?.setAttribute('aria-describedby','active-buff-tip');
    }
    panel.hidden=!row;
    if(!row)return;
    const details=`<strong>${esc(row.name)}</strong><span>${esc(row.owner)} · ${esc(row.time)}</span><p>${esc(row.description)}</p>`;
    if(panel._details!==details){panel.innerHTML=details;panel._details=details;}
  }
  root.addEventListener('pointerover',event=>{if(event.pointerType!=='touch'){hovered=keyOf(event.target);refreshTip();}});
  root.addEventListener('pointerout',event=>{if(event.pointerType!=='touch'){hovered=root.contains(event.relatedTarget)?keyOf(event.relatedTarget):null;refreshTip();}});
  root.addEventListener('focusin',event=>{focused=keyOf(event.target);refreshTip();});
  root.addEventListener('focusout',event=>{focused=root.contains(event.relatedTarget)?keyOf(event.relatedTarget):null;refreshTip();});
  root.addEventListener('click',event=>{
    const key=keyOf(event.target);if(!key)return;
    pinned=pinned===key?null:key;
    if(!pinned){focused=null;hovered=null;}
    refreshTip();
  });
  document.addEventListener('pointerdown',event=>{if(!root.contains(event.target)&&pinned){pinned=null;focused=null;refreshTip();}});
  root.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||panel.hidden)return;
    pinned=hovered=focused=null;
    refreshTip();
    event.preventDefault();event.stopPropagation();
  });
  return {render(characters, now){
    const groups=characters.map(c=>({id:c.id,name:c.name,buffs:activeFieldBuffs(c,now).map(buff=>fieldBuffReadout(buff,icons))})).filter(c=>c.buffs.length);
    rows=new Map(groups.flatMap(c=>c.buffs.map(buff=>[`${c.id}:${buff.id}`,{...buff,owner:c.name}])));
    const next=JSON.stringify(groups.map(c=>[c.id,c.name,c.buffs.map(buff=>[buff.id,buff.icon])]));
    if(next!==signature){
      signature=next;
      const focusedKey=keyOf(document.activeElement), oldGroups=new Map([...list.children].map(row=>[row.dataset.buffOwner,row]));
      // Keep buttons stable even when another effect expires or a row changes.
      for(const c of groups){
        let row=oldGroups.get(c.id);
        if(!row){
          row=document.createElement('div');row.dataset.buffOwner=c.id;row.className='active-buff-row';
          row.append(document.createElement('strong'),document.createElement('div'));
          row.lastElementChild.className='active-buff-icons';row.lastElementChild.tabIndex=0;
          row.lastElementChild.setAttribute('aria-label','Buff icons');
          list.append(row);
        }
        oldGroups.delete(c.id);
        row.firstElementChild.textContent=c.name;
        const strip=row.lastElementChild;
        const buttons=new Map([...strip.children].map(button=>[button.dataset.activeBuff,button]));
        for(const buff of c.buffs){
          const key=c.id+':'+buff.id;
          let button=buttons.get(key);
          if(!button){
            button=document.createElement('button');button.type='button';button.dataset.activeBuff=key;
            strip.append(button);
          }
          buttons.delete(key);
          button.setAttribute('aria-label',buff.name+' on '+c.name);
          if(button._icon!==buff.icon){
            button.innerHTML=buff.icon;
            button._icon=buff.icon;
            const art=button.querySelector('img');
            const fallback=()=>{button.textContent=buff.name.split(' ').map(word=>word[0]).join('').slice(0,3);};
            if(art){
              art.addEventListener('error',fallback,{once:true});
              if(art.complete&&!art.naturalWidth)fallback();
            }
          }
        }
        for(const button of buttons.values())button.remove();
      }
      for(const row of oldGroups.values())row.remove();
      if(!rows.has(pinned))pinned=null;
      if(!rows.has(hovered))hovered=null;
      if(!rows.has(focusedKey))focused=null;
    }
    root.hidden=!groups.length;
    refreshTip();
  }};
}
