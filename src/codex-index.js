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
import {cardForMonster} from './field-card-expansion.js';
import {CARD_PLAYSTYLES} from './card-playstyles.js';
import {CARDS,EQUIPMENT,FORGE,GEAR_ITEMS,GEAR_SHOP,reservedGear,SKILLS,GEAR_SLOTS,ITEMS,MAPS,MONSTERS,ORE_INFO,PLACED_CARDS,mapLevels,monsterLevel,gearIconPath,supplyIconPath} from './data.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').toLowerCase().trim();
const pageSize=18;
const placedCards=new Set(PLACED_CARDS);
const gearLabels={atk:'ATK',matk:'MATK',def:'DEF',mdef:'MDEF',hp:'HP',sp:'SP',crit:'CRIT',range:'Range'};
const gearDescription=item=>[
  Object.entries(gearLabels).filter(([key])=>Number.isFinite(item[key])&&item[key]!==0).map(([key,label])=>`${item[key]} ${label}`).join(' · '),
  traitText(item,SKILLS),
  [item.equipLevel&&`Base Lv. ${item.equipLevel}`,Number.isInteger(item.slots)&&`${item.slots} socket${item.slots===1?'':'s'}`,item.refineable&&'Refineable'].filter(x=>x!==false&&x!==undefined&&x!==0).join(' · '),
].filter(Boolean).join(' / ');

import {traitText} from './gear-traits.js';
import {miniGearFor,FIELD_MVP_GEAR_POOLS,fieldGearResidents,fieldSpeciesGearPool,mapLootSpecies,regionalGearPool} from './field-loot-policy.js';
import {armoryTierForMap,armoryLootPool} from './armory.js';
import {isArmoryId} from './armory-save-admission.js';
import {needsForgeGearId} from './forge-gear-catalog.js';
import {SUPPLY_CATALOG} from './travel-supplies.js';
import {ENCHANT_MATERIAL} from './gear-enchant-rules.js';

import {isReservedMvpReward,soloMvpCardSources} from './mvp-reward-catalog.js';
import {FUTURE_MVP_CARDS,futureMvpDescription} from './mvp-card-effects.js';

const materials=new Map(), gearSources=new Map(),legacyGearSources=new Map(), fieldCardSources=new Map(), relicSources=new Map();
const add=(table,id,line)=>{
  if(!table.has(id))table.set(id,new Set());
  table.get(id).add(line);
};
const addBoth=(item,source)=>{add(gearSources,item,source); add(legacyGearSources,item,source);};
const mapName=id=>MAPS[id]?.name||id;
for(const [id,map] of Object.entries(MAPS)){
  if(id==='camp')continue;
  const species=mapLootSpecies(map);
  const gearResidents=new Set(fieldGearResidents(map));
  if(!species.length)continue;
  for(const kind of new Set([...species,...gearResidents])){
    const monster=MONSTERS[kind];
    if(!monster)continue;
    const isBoss=map.boss&&kind===map.monster;
    const place=`${monster.name} (${map.name})`;
    if(gearResidents.has(kind)){
      if(!map.boss) {
        for(const item of fieldSpeciesGearPool(id,kind,{armory:true,forgeGear:true}))add(gearSources,item,`Drop: ${place}`);
        for(const item of fieldSpeciesGearPool(id,kind))add(legacyGearSources,item,`Drop: ${place}`);
        if(map.miniBoss===kind&&map.count>=4){
          const reward=miniGearFor(id,kind);
          if(reward)add(gearSources,reward,`Miniboss: ${place}`);
        }
      }else{
        if(isBoss)for(const item of regionalGearPool(id))addBoth(item,`MVP: ${place}`);
        for(const item of monster.gearDrop?.pool??[])
          if(isBoss||!reservedGear(item))addBoth(item,`Drop: ${place}`);
        if(isBoss){
          const tier=armoryTierForMap(id,Math.max(mapLevels(id)?.[1]||0,monsterLevel({kind,mapId:id})));
          for(const item of armoryLootPool(tier,{forgeGear:true}))add(gearSources,item,`Armory drop: ${place}`);
        }
      }
    }
    if(monster.material)add(materials,monster.material,`Drop: ${place}`);
    const cardId=cardForMonster(kind);
    if(placedCards.has(cardId)||(!isBoss&&CARDS[cardId]?.staged))add(fieldCardSources,cardId,`${isBoss?'MVP':'Drop'}: ${place}`);
  }
}
for(const enc of Object.values(FIELD_MVP_ENCOUNTERS).filter(e=>e.artReady)){
  const place=`${enc.name} (${mapName(enc.mapId)})`;
  for(const item of FIELD_MVP_GEAR_POOLS[enc.id]||[])addBoth(item,`MVP: ${place}`);
  const tier=armoryTierForMap(enc.mapId,Math.max(mapLevels(enc.mapId)?.[1]||0,monsterLevel({kind:enc.kind,mapId:enc.mapId})));
  for(const item of armoryLootPool(tier,{forgeGear:true}))add(gearSources,item,`Armory fallback: ${place}`);
  if(placedCards.has(cardForMonster(enc.kind)))add(fieldCardSources,cardForMonster(enc.kind),`MVP: ${place}`);
}
for(const item of GEAR_SHOP) {
  add(gearSources,item,'Buy: Camp → Merchant → Equipment');
  if(!isArmoryId(item))add(legacyGearSources,item,'Buy: Camp → Merchant → Equipment');
}

const oreSources={
  emveretarcon:[`Drop: ${mapName('payon')}, ${mapName('mjolnir-dead-pit')}`],
  oridecon:[`Drop: ${mapName('payon')}, ${mapName('mjolnir-dead-pit')}, ${mapName('magma-2f')} (ordinary monsters)`],
  elunium:[`Drop: ${mapName('payon')}, ${mapName('mjolnir-dead-pit')}`],
  bradium:['Exchange: Camp → Exchange (3 Oridecon + 50,000 Zeny)'],
  carnium:['Exchange: Camp → Exchange (3 Elunium + 50,000 Zeny)'],
};
// Index recipes from the actual Forge catalog, not from field drop guesses.
for(const item of Object.keys(FORGE))add(relicSources,item,'Craft: Camp → Insignias');
add(relicSources,'training','Starter equipment');
add(relicSources,'sanctuary','Reward: first Baphomet expedition clear');

const entries=[
  ...Object.entries(CARDS).filter(([id])=>!isReservedMvpReward(id)).map(([id,card])=>({id,group:'cards',name:card.name,kind:card.mvp?`MVP · ${CARD_PLAYSTYLES[id]?.role||'Card'}`:card.slotLabel||'Card',roId:card.roId,
    icon:card.art||card.icon,art:Boolean(card.art),detail:'0★ · '+rankedCardDescription(card,id,0),
    sources:[...(fieldCardSources.get(id)||[])],
    needsFieldCards:card.staged===true,available:card.staged===true||placedCards.has(id)})),
  ...Object.entries(FUTURE_MVP_CARDS).map(([id,card])=>({id,group:'cards',name:card.name,kind:`MVP · ${card.slotLabel}`,
    roId:card.roId,icon:`/assets/card-art/${id}.png`,art:true,detail:'0★ · '+futureMvpDescription(id,0),
    sources:[`Solo MVP reward: ${mapName(soloMvpCardSources[id].mapId)}`],needsSolo:true})),
  ...Object.entries(GEAR_ITEMS).map(([id,item])=>({id,group:'items',name:item.name,kind:item.kind||GEAR_SLOTS[item.slot]||'Equipment',
    icon:gearIconPath(item),detail:gearDescription(item),roId:item.roId,record:'items',sources:[...(gearSources.get(id)||[])].sort((a,b)=>Number(!a.startsWith('Buy:'))-Number(!b.startsWith('Buy:'))),legacySources:[...(legacyGearSources.get(id)||[])],needsForge:needsForgeGearId(id)})),
   ...Object.entries(ITEMS).filter(([id])=>!Object.hasOwn(SUPPLY_CATALOG,id)).map(([id,item])=>({id,group:'items',name:item.name,kind:item.type?item.type[0].toUpperCase()+item.type.slice(1):'Supply',
    icon:supplyIconPath(item.roId),detail:item.description||ORE_INFO[item.name]?.description||
      (item.hp?`Restores ${item.hp} HP`:item.sp?`Restores ${item.sp} SP`:null),roId:item.roId,sources:oreSources[id]||[]})),
  ...Object.entries(EQUIPMENT).map(([id,item])=>({id,group:'items',name:item.name,kind:'Relic',detail:item.description,sources:[...(relicSources.get(id)||[])]})),
  ...[...materials].filter(([name])=>!Object.values(ITEMS).some(item=>item.name===name)).map(([name,sources])=>({id:name,group:'items',name:name.replaceAll('_',' '),kind:'Field material',
    icon:supplyIconPath(name),detail:'Crafting material',sources:[...sources]})),
  ...Object.entries(SUPPLY_CATALOG).map(([id,item])=>({id,group:'items',name:item.name,kind:'Supply',
    icon:supplyIconPath(item.roId||item.roIconId),sources:['Buy: Camp → Merchant → Supplies',...(id==='red_potion'?['Drop: ordinary field monsters while carried stock is low']:[])]})),
  {id:ENCHANT_MATERIAL,group:'items',name:ENCHANT_MATERIAL,kind:'Enchanting material',needsForge:true,sources:['Earn from field monsters; collect at Camp → Enchant.']},
].sort((a,b)=>a.name.localeCompare(b.name)||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));
for(const entry of entries) entry.search=normalize([entry.name,entry.kind,entry.roId,entry.id,...entry.sources].filter(Boolean).join(' '));

const legacyEntries=entries.map(entry=>entry.legacySources?{
  ...entry,sources:entry.legacySources,
  search:normalize([entry.name,entry.kind,entry.roId,entry.id,...entry.legacySources].filter(Boolean).join(' ')),
}:entry);
export function codexIndexPage(query='', group='all', page=0, {obtainableOnly=false,forge=false,solo=false,fieldCards=false,armory=true}={}) {
  const tokens=normalize(query).split(' ').filter(Boolean);
  const matches=(armory?entries:legacyEntries).filter(entry=>(!entry.needsFieldCards||fieldCards)&&(!entry.needsSolo||solo)&&(!obtainableOnly||(entry.sources.length&&(!entry.needsForge||forge)))&&(group==='all'||entry.group===group)&&tokens.every(token=>entry.search.includes(token)));
  if(tokens.length)matches.sort((a,b)=>Number(normalize(b.name)===tokens.join(' '))-Number(normalize(a.name)===tokens.join(' ')));
  const pages=Math.ceil(matches.length/pageSize);
  const current=Math.max(0,Math.min(pages-1,Math.floor(page)||0));
  return {entries:matches.slice(current*pageSize,(current+1)*pageSize),total:matches.length,page:current,pages};
}

const groups=[['all','All'],['items','Items'],['cards','Cards']];
function indexResults(records, view) {
  const result=codexIndexPage(view.query,view.group,view.page,view);
  view.page=result.page;
  const tiles=result.entries.map(entry=>{
    const isCard=entry.group==='cards';
    const known=isCard?records.cards?.[entry.id]:entry.record?records[entry.record]?.[entry.id]:null;
    return `<article class="codex-index-entry${entry.art?' has-card-art':''}">
      <div class="codex-index-art">${entry.icon?`<img src="${esc(entry.icon)}" alt="" loading="lazy">`:'<span aria-hidden="true">◇</span>'}</div>
      <div class="codex-index-info"><small>${esc(entry.kind)}</small><strong>${esc(entry.name)}</strong>
        ${entry.detail?`<p>${esc(entry.detail)}</p>`:''}
        ${entry.sources.length?`<div class="codex-entry-sources"><small><b>How to get it</b></small><ul>${entry.sources.slice(0,3).map(source=>`<li>${esc(source)}</li>`).join('')}</ul>
          ${entry.sources.length>3?`<details><summary>${entry.sources.length-3} more sources</summary><ul>${entry.sources.slice(3).map(source=>`<li>${esc(source)}</li>`).join('')}</ul></details>`:''}</div>`:''}
        ${!view.obtainableOnly&&!isCard&&entry.roId?`<small>Item ID ${esc(entry.roId)}</small>`:''}
        ${!view.obtainableOnly&&isCard&&!entry.available?'<small>Not in the current field drop list.</small>':''}
        ${isCard&&view.ownedLink?'<div class="detail-actions"><button type="button" data-hud-owned-cards>Manage owned cards</button><button type="button" data-hud-rules>Stacking rules</button></div>':''}
        ${!view.obtainableOnly&&(isCard||entry.record)?`<span class="codex-index-status${known?' is-recorded':''}">${known?'Discovered':'Not discovered'}</span>`:''}</div></article>`;
  }).join('');
  return `<p class="codex-index-count" role="status">${result.total?`${result.page*pageSize+1}–${result.page*pageSize+result.entries.length} of ${result.total} entries`:'No available items or cards match your search.'}</p>
    ${tiles?`<div class="codex-index-results">${tiles}</div>`:''}
    ${result.pages>1?`<nav class="codex-index-pages" aria-label="Reference index pages"><button type="button" data-codex-index-page="-1" ${result.page===0?'disabled':''}>Previous</button><span>Page ${result.page+1} of ${result.pages}</span><button type="button" data-codex-index-page="1" ${result.page+1>=result.pages?'disabled':''}>Next</button></nav>`:''}`;
}

export function codexIndexMarkup(records,view) {
  return `<section class="codex-section codex-index" id="codex-index">
    <h3><span>Item &amp; Card Index</span><small>Reference</small></h3>
    <p class="codex-index-intro">${view.obtainableOnly?'Find where to buy, farm or earn items and cards available in the game.':'Look up items and cards, including ones you haven’t collected.'}</p>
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
