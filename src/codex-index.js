import {rankedCardDescription} from './card-description.js';
import {bossCardDamageReadout,ORDINARY_DAMAGE_CAP_PCT,ORDINARY_RESISTANCE_CAP_PCT} from './ordinary-card-effects.js';

export function stackingCapsMarkup(){
 return `<section class="codex-section" aria-labelledby="card-caps-heading">
  <h3><span id="card-caps-heading">Stacking &amp; Caps</span><small>Cards</small></h3>
  <div class="inventory-row"><div><strong>Ordinary card damage: +${ORDINARY_DAMAGE_CAP_PCT}% per hit</strong><p>Add the bonuses that match the attack and target, then apply the cap. Two 0★ Abysmal Knight Cards grant +42.5% on paper, but +${ORDINARY_DAMAGE_CAP_PCT}% applies to physical hits against MVPs and minibosses.</p></div></div>
  <div class="inventory-row"><div><strong>Ordinary card resistance: ${ORDINARY_RESISTANCE_CAP_PCT}%</strong><p>Resistances that match an incoming hit add up to this limit. That is separate from defense and MVP card effects.</p></div></div>
  <div class="inventory-row"><div><strong>MVP card signatures are separate</strong><p>The same MVP signature applies once per adventurer. These effects are separate from the ordinary damage and resistance caps.</p></div></div>
  <div class="inventory-row"><div><strong>Check your build</strong><p>Character → Stats shows what your boss-targeting ordinary cards add before and after the cap. Other bonuses depend on the element, race, size, or skill involved.</p></div></div>
 </section>`;
}
export function bossCardDamageMarkup(profile){
 const {raw,effective,cap}=bossCardDamageReadout(profile);
 if(!raw)return '';
 return `<div class="inventory-row" data-boss-card-damage><div><strong>Physical card damage vs. MVPs and minibosses</strong><p>+${raw}% from boss-targeting cards · +${cap}% shared cap with other matching ordinary card bonuses.</p></div><strong>+${effective}% active</strong></div>`;
}
import {FIELD_MVP_ENCOUNTERS} from './field-mvp.js';
import {cardForMonster, encounterCardRate} from './field-card-expansion.js';
import {CARD_PLAYSTYLES} from './card-playstyles.js';
import {CARDS,EQUIPMENT,GEAR_ITEMS,GEAR_SLOTS,ITEMS,MAPS,MONSTERS,ORE_INFO,PLACED_CARDS,PLACED_MONSTERS,gearIconPath,supplyIconPath} from './data.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').toLowerCase().trim();
const pageSize=18;
const placedCards=new Set(PLACED_CARDS);
const gearLabels={atk:'ATK',matk:'MATK',def:'DEF',mdef:'MDEF',hp:'HP',sp:'SP',crit:'CRIT',range:'Range'};
const gearDescription=item=>[
  Object.entries(gearLabels).filter(([key])=>Number.isFinite(item[key])&&item[key]!==0).map(([key,label])=>`${item[key]} ${label}`).join(' · '),
  [item.equipLevel&&`Base Lv. ${item.equipLevel}`,Number.isInteger(item.slots)&&`${item.slots} socket${item.slots===1?'':'s'}`,item.refineable&&'Refineable'].filter(x=>x!==false&&x!==undefined&&x!==0).join(' · '),
].filter(Boolean).join(' / ');

const materials=new Map();
for (const id of PLACED_MONSTERS) {
  const monster=MONSTERS[id];
  if(!monster?.material) continue;
  if(!materials.has(monster.material)) materials.set(monster.material,[]);
  materials.get(monster.material).push(monster.name);
}

const fieldBossByCard=new Map(Object.values(FIELD_MVP_ENCOUNTERS).map(e=>[cardForMonster(e.kind),e]));
const cardSource=id=>{
  const boss=fieldBossByCard.get(id), dedicated=Object.values(MAPS).find(m=>m.boss&&m.monster===id);
  if(boss||dedicated)return `MVP source: ${(boss&&MAPS[boss.mapId]?.name)||dedicated?.name} · ${encounterCardRate({isFieldMvp:!!boss,isDedicatedBoss:!!dedicated})*100}% on eligible defeats`;
  return placedCards.has(id)&&MONSTERS[id]?`Field source: ${MONSTERS[id].name}`:null;
};
const entries=[
  ...Object.entries(CARDS).map(([id,card])=>({id,group:'cards',name:card.name,kind:card.mvp?`MVP · ${CARD_PLAYSTYLES[id]?.role||'Card'}`:card.slotLabel||'Card',roId:card.roId,
    icon:card.art||card.icon,art:Boolean(card.art),detail:'0★ · '+rankedCardDescription(card,id,0),
    source:cardSource(id),catalogV2:card.requiresCatalogV2===true,available:placedCards.has(id)})),
  ...Object.entries(GEAR_ITEMS).map(([id,item])=>({id,group:'items',name:item.name,kind:item.kind||GEAR_SLOTS[item.slot]||'Equipment',
    icon:gearIconPath(item),detail:gearDescription(item),roId:item.roId,record:'items'})),
  ...Object.entries(ITEMS).map(([id,item])=>({id,group:'items',name:item.name,kind:item.type?item.type[0].toUpperCase()+item.type.slice(1):'Supply',
    icon:supplyIconPath(item.roId),detail:item.description||ORE_INFO[item.name]?.description||
      (item.hp?`Restores ${item.hp} HP`:item.sp?`Restores ${item.sp} SP`:null),roId:item.roId})),
  ...Object.entries(EQUIPMENT).map(([id,item])=>({id,group:'items',name:item.name,kind:'Relic',detail:item.description})),
  ...[...materials].filter(([name])=>!Object.values(ITEMS).some(item=>item.name===name)).map(([name,sources])=>({id:name,group:'items',name,kind:'Field material',
    icon:supplyIconPath(name),detail:'Crafting material',source:`Field source: ${sources.join(', ')}`})),
].sort((a,b)=>a.name.localeCompare(b.name)||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));
for(const entry of entries) entry.search=normalize([entry.name,entry.kind,entry.roId,entry.id,entry.source].filter(Boolean).join(' '));

export function codexIndexPage(query='', group='all', page=0, {catalogV2=false,knownCards={}}={}) {
  const tokens=normalize(query).split(' ').filter(Boolean);
  const matches=entries.filter(entry=>(!entry.catalogV2||catalogV2||knownCards[entry.id]===true)&&(group==='all'||entry.group===group)&&tokens.every(token=>entry.search.includes(token)));
  const pages=Math.ceil(matches.length/pageSize);
  const current=Math.max(0,Math.min(pages-1,Math.floor(page)||0));
  return {entries:matches.slice(current*pageSize,(current+1)*pageSize),total:matches.length,page:current,pages};
}

const groups=[['all','All'],['items','Items'],['cards','Cards']];
function indexResults(records, view) {
  const result=codexIndexPage(view.query,view.group,view.page,{catalogV2:view.catalogV2===true,knownCards:records.cards});
  view.page=result.page;
  const tiles=result.entries.map(entry=>{
    const isCard=entry.group==='cards';
    const known=isCard?records.cards?.[entry.id]:entry.record?records[entry.record]?.[entry.id]:null;
    return `<article class="codex-index-entry${entry.art?' has-card-art':''}">
      <div class="codex-index-art">${entry.icon?`<img src="${esc(entry.icon)}" alt="" loading="lazy">`:'<span aria-hidden="true">◇</span>'}</div>
      <div class="codex-index-info"><small>${esc(entry.kind)}</small><strong>${esc(entry.name)}</strong>
        ${entry.detail?`<p>${esc(entry.detail)}</p>`:''}
        ${entry.source&&(!entry.catalogV2||view.catalogV2)?`<small>${esc(entry.source)}</small>`:''}
        ${!isCard&&entry.roId?`<small>Item ID ${esc(entry.roId)}</small>`:''}
        ${isCard&&!entry.available&&!(entry.catalogV2&&view.catalogV2)?'<small>Not in the current field drop list.</small>':''}
        ${isCard||entry.record?`<span class="codex-index-status${known?' is-recorded':''}">${known?'Discovered':'Not discovered'}</span>`:''}</div></article>`;
  }).join('');
  return `<p class="codex-index-count" role="status">${result.total?`${result.page*pageSize+1}–${result.page*pageSize+result.entries.length} of ${result.total} entries`:'No entries match your search.'}</p>
    ${tiles?`<div class="codex-index-results">${tiles}</div>`:''}
    ${result.pages>1?`<nav class="codex-index-pages" aria-label="Reference index pages"><button type="button" data-codex-index-page="-1" ${result.page===0?'disabled':''}>Previous</button><span>Page ${result.page+1} of ${result.pages}</span><button type="button" data-codex-index-page="1" ${result.page+1>=result.pages?'disabled':''}>Next</button></nav>`:''}`;
}

export function codexIndexMarkup(records,view) {
  return `<section class="codex-section codex-index" id="codex-index">
    <h3><span>Item &amp; Card Index</span><small>Reference</small></h3>
    <p class="codex-index-intro">Look up named items and cards, including ones you haven’t collected. Looking something up does not unlock it in Discover.</p>
    <div class="codex-index-controls"><label for="codex-index-query">Find an item or card<input id="codex-index-query" type="search" value="${esc(view.query)}" placeholder="Try Scorpion Card or Oridecon" autocomplete="off"></label>
      <div class="codex-index-filters" role="group" aria-label="Reference entry type">${groups.map(([id,label])=>`<button type="button" data-codex-index-group="${id}" aria-pressed="${view.group===id}">${label}</button>`).join('')}</div></div>
    <div data-codex-index-results>${indexResults(records,view)}</div></section>`;
}

export function mountCodexIndex(root,records,view) {
  const results=root.querySelector('[data-codex-index-results]');
  const search=root.querySelector('#codex-index-query');
  const render=()=>{results.innerHTML=indexResults(records,view);};
  search.addEventListener('input',()=>{view.query=search.value;view.page=0;render();});
  root.addEventListener('click',event=>{
    const group=event.target.closest('[data-codex-index-group]');
    if(group){
      view.group=group.dataset.codexIndexGroup;view.page=0;
      root.querySelectorAll('[data-codex-index-group]').forEach(button=>button.setAttribute('aria-pressed',String(button===group)));
      render();return;
    }
    const button=event.target.closest('[data-codex-index-page]');
    if(!button||button.disabled)return;
    view.page+=Number(button.dataset.codexIndexPage);
    render();search.focus({preventScroll:true});search.scrollIntoView({block:'nearest'});
  });
}
