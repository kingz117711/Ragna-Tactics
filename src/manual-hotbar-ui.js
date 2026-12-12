import {SKILLS, MONSTERS, skillCatalog, isActiveSkill, learnedRank} from './data.js';
import {skillIcon} from './skills-ui.js';
import {MANUAL_HOTBAR_KEYS, manualHotbarSlots, manualHotbarIndex} from './manual-hotbar.js';
import {manualSkillAim, manualSkillCooldown, manualSkillReadyError} from './sim.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const prompts={ground:'Choose a point on the ground',ally:'Choose an adventurer',enemy:'Click a monster to aim'};

export function createManualHotbar({state,actor,mapId,canUse,issue,showAssign,lockedEnemy,rememberEnemy,notify,refresh,clearOrder,explicitTarget=()=>false}){
  const $=id=>document.getElementById(id);
  const root=$('manual-hotbar');
  let mode='compact',aim=null,slotsSignature='';
  const labels={hidden:'Show Quick Skill',compact:'Show F1–F4',expanded:'Hide Quick Skill'};
  const nextMode={hidden:'compact',compact:'expanded',expanded:'hidden'};
  const cancel=()=>{const had=Boolean(aim);aim=null;return had;};
  const currentAim=()=>{
    const c=actor();
    if(aim&&(!c||!canUse()||aim.actorId!==c.id||aim.mapId!==mapId()||manualHotbarSlots(c)[aim.index]!==aim.skillId))cancel();
    return aim;
  };
  function assign(c,index=0){
    cancel();
    const slots=manualHotbarSlots(c);
    const list=skillCatalog(c.job).filter(([id])=>isActiveSkill(id)&&learnedRank(c,id)>0);
    const rows=MANUAL_HOTBAR_KEYS.map((key,i)=>`<label class="manual-assignment-row" for="manual-bind-${i}"><kbd>${key}</kbd><span>Slot ${i+1}</span>
      <select id="manual-bind-${i}" data-manual-bind="${i}"><option value="">Empty</option>${list.map(([id,skill])=>`<option value="${esc(id)}" ${slots[i]===id?'selected':''}>${esc(skill.name)}</option>`).join('')}</select></label>`).join('');
    showAssign(c,`<p>These shortcuts only affect manual casts. Auto-Combo and auto-buffs keep their own settings. Choosing a skill already assigned moves it to this slot.</p><div class="manual-assignment-list">${rows}</div>`);
    const dialog=$('modal');
    for(const input of dialog.querySelectorAll('[data-manual-bind]'))input.addEventListener('change',()=>{
      if(issue({type:'manual-hotbar-slot',ids:[c.id],slot:Number(input.dataset.manualBind),skillId:input.value||null},{quiet:true})){
        const updated=manualHotbarSlots(c);
        for(const el of dialog.querySelectorAll('[data-manual-bind]')) el.value=updated[Number(el.dataset.manualBind)]||'';
      }else input.value=manualHotbarSlots(c)[Number(input.dataset.manualBind)]||'';
    });
    $('manual-bind-'+index)?.focus({preventScroll:true});
  }
  function cast(c,skillId,target={}){
    const previous=aim;
    aim=null;
    const ok=issue({type:'manual-skill',ids:[c.id],skillId,mapId:mapId(),...target},{quiet:true});
    if(!ok)aim=previous;
    else if(target.targetId)rememberEnemy(c,target.targetId);
    refresh();
    return ok;
  }
  function slot(index,{pointer=false}={}){
    const c=actor();
    if(!c||!canUse())return false;
    const id=manualHotbarSlots(c)[index];
    if(!id){
      if(pointer)assign(c,index);
      else notify(`Slot ${MANUAL_HOTBAR_KEYS[index]} is empty. Use Edit skills to assign one.`);
      return true;
    }
    const mode=manualSkillAim(c,id);
    if(!mode)return true;
    if(aim?.index===index&&currentAim()){cancel();refresh();return true;}
    const error=manualSkillReadyError(state(),c,id,mapId());
    if(error){notify(error);return true;}
    clearOrder();
    if(mode==='self'){cast(c,id);return true;}
    aim={actorId:c.id,mapId:mapId(),index,skillId:id,mode};
    const target=mode==='enemy'&&!explicitTarget()?lockedEnemy(c):null;
    if(target)cast(c,id,{targetId:target.id});
    else refresh();
    return true;
  }
  function consume(point,enemy,hero){
    const pending=currentAim();
    if(!pending)return false;
    const c=actor();
    if(pending.mode==='enemy'){
      if(!enemy)notify('Click a living monster, or press Esc to cancel.');
      else cast(c,pending.skillId,{targetId:enemy.id});
    }else if(pending.mode==='ally'){
      if(!hero)notify('Choose an adventurer, or press Esc to cancel.');
      else cast(c,pending.skillId,{allyId:hero.id});
    }else if(point)cast(c,pending.skillId,{point});
    else notify('Choose walkable ground, or press Esc to cancel.');
    return true;
  }
  function row(ids,offset){
    return ids.map((id,i)=>{
      const index=offset+i,key=MANUAL_HOTBAR_KEYS[index],label=SKILLS[id]?.name;
      return `<button type="button" class="manual-slot${id?'':' is-empty'}" data-manual-slot="${index}" aria-keyshortcuts="${key}" aria-label="${key}: ${esc(label||'Empty, assign skill')}">
        <kbd>${key}</kbd>${id?skillIcon(id,{size:'sm'}):'<span aria-hidden="true" class="manual-empty-mark">+</span>'}<span class="manual-slot-name">${esc(label||'Empty')}</span><span class="manual-slot-cooldown" aria-hidden="true" hidden></span></button>`;
    }).join('');
  }
  function render(){
    const c=actor(),pending=currentAim();
    root.hidden=!c;
    if(!c)return;
    const ids=manualHotbarSlots(c),s=state(),sig=c.id+'|'+ids.join(',');
    if(slotsSignature!==sig){
      $('manual-major').innerHTML=row(ids.slice(0,4),0);
      $('manual-extra').innerHTML=row(ids.slice(4),4);
      slotsSignature=sig;
    }
    root.dataset.mode=mode;
    const expanded=mode==='expanded',collapsed=mode==='hidden';
    const extra=$('manual-extra-shell');
    extra.inert=!expanded;
    extra.setAttribute('aria-hidden',String(!expanded));
    $('manual-major').hidden=collapsed;
    $('manual-edit').hidden=collapsed;
    $('manual-owner').hidden=collapsed;
    $('manual-expand').textContent=labels[mode];
    $('manual-owner').textContent=c.name+' · Quick Skill';
    for(const b of root.querySelectorAll('[data-manual-slot]')){
      const i=Number(b.dataset.manualSlot),id=ids[i],badge=b.querySelector('.manual-slot-cooldown');
      const cooldown=id?manualSkillCooldown(s,c,id):0;
      const error=id?manualSkillReadyError(s,c,id,mapId()):null;
      if(id)b.setAttribute('aria-disabled',String(Boolean(error)));else b.removeAttribute('aria-disabled');
      b.setAttribute('aria-pressed',String(pending?.index===i));
      b.title=id?`${SKILLS[id].name} · ${error||'Ready'}`:'Assign a learned skill';
      badge.hidden=!(cooldown>0);
      if(!badge.hidden)badge.textContent=cooldown<1?'<1':String(Math.ceil(cooldown));
    }
    const target=lockedEnemy(c), text=pending?`${SKILLS[pending.skillId].name} · ${prompts[pending.mode]} · Esc to cancel`
      :c.cast?.kind==='manual-skill'?`Casting ${c.cast.skill} · Esc to cancel`
      :target&&mode!=='hidden'?`Target: ${MONSTERS[target.kind]?.name||'Monster'}`:'';
    const hint=$('manual-hint');
    if(hint.textContent!==text)hint.textContent=text;
    hint.hidden=!text;
  }
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(b.id==='manual-expand'){mode=nextMode[mode];render();}
    else if(b.id==='manual-edit'){const c=actor();if(c&&canUse())assign(c);}
    else if(Object.hasOwn(b.dataset,'manualSlot'))slot(Number(b.dataset.manualSlot),{pointer:true});
  });
  return {render,cancel,consume,currentAim,openEditor:assign,key(event){
    const i=manualHotbarIndex(event.key);
    if(i<0||!actor()||!canUse())return false;
    if(!event.repeat)slot(i);
    return true;
  }};
}
