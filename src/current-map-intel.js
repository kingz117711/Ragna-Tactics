import { MAPS, MONSTERS, EQUIPMENT, GEAR_ITEMS, reservedGear, CARDS, gearIconPath, mapLevels, monsterLevel, supplyIconPath } from './data.js';
import { fieldMvpForMap } from './field-mvp.js';
import { miniGearFor, fieldSpeciesGearPool, regionalGearPool, FIELD_MVP_GEAR_POOLS } from './field-loot-policy.js';
import { armoryTierForMap, armoryLootPool } from './armory.js';

import { cardForMonster, fieldCardDropOdds } from './field-card-expansion.js';
import { isReservedMvpReward } from './mvp-reward-catalog.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names = { normal:'Ordinary', elite:'Elite', miniboss:'Miniboss', boss:'Expedition MVP', fieldMvp:'Field MVP' };
const priority = ['normal','elite','miniboss','boss','fieldMvp'];

// Use the simulation's resident spawn records, including enemies currently
// respawning. Map art/zone labels also contain species that do not spawn here.
export function currentMapIntel(mapId, field, {armory = false, forgeGear = false} = {}) {
  const map = MAPS[mapId];
  if (!map) return { mobs: [], loot: [] };
  const resident = new Map();
  for (const mob of field?.monsters ?? []) {
    const definition = MONSTERS[mob.kind];
    if (!definition) continue;
    const kind = mob.isFieldMvp ? 'fieldMvp' : map.boss && mob.kind === map.monster ? 'boss' : mob.isMiniBoss ? 'miniboss' : mob.isElite ? 'elite' : 'normal';
    const key = kind+':'+mob.kind;
    if (!resident.has(key)) resident.set(key,{ key, id:mob.kind, kind, name:definition.name, level:monsterLevel(mob) });
  }
  const mobs = [...resident.values()].sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind)||a.name.localeCompare(b.name));
  const loot = [];
  const add = (title, note, ids, allowed) => {
    const items = [...new Set(ids)].filter(id=>GEAR_ITEMS[id]||EQUIPMENT[id]);
    if (items.length) loot.push({title,note,items,keys:mobs.filter(allowed).map(mob=>mob.key)});
  };
  for (const row of mobs.filter(mob=>mob.kind!=='fieldMvp')) {
    if (!map.boss) {
      add('Field equipment','Random from this monster’s pool, regardless of your roster.',
        fieldSpeciesGearPool(mapId,row.id,{armory,forgeGear}),mob=>mob.key===row.key);
      const reward=armory&&row.kind==='miniboss'&&miniGearFor(mapId,row.id);
      if(reward)add('Miniboss specialty','Can replace the miniboss Armory drop.',[reward],mob=>mob.key===row.key);
      continue;
    }
    if(row.kind==='boss')add('Expedition rewards','Equipment earned by defeating the MVP.',regionalGearPool(mapId),mob=>mob.key===row.key);
    const extra=MONSTERS[row.id].gearDrop;
    if (extra?.chance>0) add(row.name,'Extra drops specific to this monster.',
      extra.pool.filter(id=>row.kind==='boss'||!reservedGear(id)),mob=>mob.key===row.key);
  }
  if (mobs.some(mob=>mob.kind==='fieldMvp')) {
    const enc=fieldMvpForMap(mapId);
    if (enc) add(enc.name+' · Field MVP','Eligible first clear guarantees a gear roll from this pool; repeats have a 25% gear roll.',FIELD_MVP_GEAR_POOLS[enc.id]??[],mob=>mob.kind==='fieldMvp');
  }
  if (mobs.some(mob=>mob.kind==='boss'&&mob.id==='baphomet')) {
    add('Baphomet · First clear','One-time expedition reward.', ['sanctuary'],mob=>mob.kind==='boss'&&mob.id==='baphomet');
  }
  if (armory) {
    for(const row of mobs) {
      if(row.kind!=='boss'&&row.kind!=='fieldMvp')continue;
      const tier=armoryTierForMap(mapId,Math.max(row.level,mapLevels(mapId)?.[1]||0));
      const pool=armoryLootPool(tier,{forgeGear});
      add('Lv. '+tier+' armory drops',`${names[row.kind]} · Fallback if another gear reward was not collected.`,
        pool,mob=>mob.key===row.key);
    }
  }
  return {mobs:mobs.map(mob=>({
    ...mob,
    loot:loot.filter(group=>group.keys.includes(mob.key))
      .sort((a,b)=>Number(b.title===mob.name)-Number(a.title===mob.name)),
  })),loot};
}


const rankLine=mob=>`Lv. ${esc(mob.level)} · ${esc(names[mob.kind])}`;
const portrait=(mob,getPortrait,style)=> {
  const source=getPortrait?.(mob.id);
  return source?`<img class="${style}" src="${esc(source)}" alt="" decoding="async">`:'';
};

function lootGroupMarkup({title,note,items},i){
  return `<details ${i===0?'open':''}><summary><span>${esc(title)}</span><small>${items.length} items</small></summary>
    <p>${esc(note)}</p><ul class="map-intel-items">${items.map(id=>{
      const item=GEAR_ITEMS[id]??EQUIPMENT[id], icon=GEAR_ITEMS[id]&&gearIconPath(item);
      return `<li>${icon?`<img src="${esc(icon)}" alt="" width="22" height="22" loading="lazy">`:''}${esc(item.name)}</li>`;
    }).join('')}</ul></details>`;
}
function speciesRewards(mob,{fieldCards=false}={}){
  const material=MONSTERS[mob.id]?.material, id=cardForMonster(mob.id), card=CARDS[id];
  const eligible=card&&!isReservedMvpReward(id)&&(!card.staged||fieldCards);
  const odds=eligible?fieldCardDropOdds({cardId:id,isMvp:mob.kind==='boss'||mob.kind==='fieldMvp',
    isMiniBoss:mob.kind==='miniboss',hasElite:mob.kind==='elite'}):'';
  const rate=mob.kind==='elite'?odds.split(' · ').at(-1):odds;
  const rows=[
    material&&[material,supplyIconPath(material),'Monster material'],
    eligible&&[card.name,card.icon,rate],
  ].filter(Boolean);
  return rows.length?`<ul class="map-intel-species-rewards">${rows.map(([label,icon,note])=>`<li>${icon?`<img width="23" height="23" src="${esc(icon)}" alt="">`:''}<span><strong>${esc(label)}</strong><small>${esc(note)}</small></span></li>`).join('')}</ul>`:'';
}
function selectedMonsterMarkup(mob,options){
  if(!mob)return '<p class="map-intel-empty">There are no resident monsters on this map.</p>';
  return `<header class="map-intel-monster">
      ${portrait(mob,options.monsterPortrait,'map-intel-detail-sprite')}
      <div><p class="eyebrow">${rankLine(mob)}</p><h3>${esc(mob.name)}</h3></div>
    </header>
    <div class="map-intel-drops">${speciesRewards(mob,options)}<h4>Equipment drops</h4>${mob.loot.length?mob.loot.map(lootGroupMarkup).join(''):'<p>No known equipment drops for this encounter.</p>'}</div>`;
}

export function currentMapIntelMarkup(mapId,field,options={}){
  if(MAPS[mapId]?.towerInstance)return '<p>No drops or rewards are enabled in the Tower pilot.</p>';
  const {mobs}=currentMapIntel(mapId,field,options);
  const getPortrait=options.monsterPortrait;
  const text=mobs.length===1?'1 encounter':`${mobs.length} encounters`;
  return `<div class="map-intel"><section class="map-intel-directory" aria-labelledby="map-intel-mobs">
    <header class="map-intel-directory-header"><h3 id="map-intel-mobs">Monsters</h3><span>${text}</span></header>
    ${mobs.length?`<p>Select a monster to see its drops.</p><ul class="map-intel-mobs">${mobs.map((mob,i)=>`<li><button type="button" data-map-intel-mob="${esc(mob.key)}" aria-controls="map-intel-selection" aria-pressed="${i===0}" data-rank="${esc(mob.kind)}">
      ${portrait(mob,getPortrait,'map-intel-card-sprite')}
      <span><strong>${esc(mob.name)}</strong><small>${rankLine(mob)}</small></span>
    </button></li>`).join('')}</ul>`:''}
  </section><section id="map-intel-selection" class="map-intel-selection" aria-label="Selected monster’s drops" aria-live="polite">${selectedMonsterMarkup(mobs[0],options)}</section></div>`;
}

export function bindCurrentMapIntel(root,mapId,field,options={}){
  const {mobs}=currentMapIntel(mapId,field,options);
  const panel=root.querySelector('#map-intel-selection');
  const entries=new Map(mobs.map(mob=>[mob.key,mob]));
  root.querySelector('.map-intel-mobs')?.addEventListener('click',event=>{
    const button=event.target.closest('[data-map-intel-mob]');
    if(!button||button.getAttribute('aria-pressed')==='true')return;
    const mob=entries.get(button.dataset.mapIntelMob);
    if(!mob)return;
    root.querySelector('[data-map-intel-mob][aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    panel.innerHTML=selectedMonsterMarkup(mob,options);
  });
}

// Reuse the map directory's actual reward policy for the field target panel.
export function monsterDropMarkup(mapId,field,mob,options={}) {
  if(MAPS[mapId]?.towerInstance)return '<p>No drops or rewards are enabled in the Tower pilot.</p>';
  if(!mob)return '';
  const map=MAPS[mapId];
  const kind=mob.isFieldMvp?'fieldMvp':map?.boss&&mob.kind===map.monster?'boss':mob.isMiniBoss?'miniboss':mob.isElite?'elite':'normal';
  const row=currentMapIntel(mapId,field,options).mobs.find(entry=>entry.key===kind+':'+mob.kind);
  if(!row)return '<p>No known drops.</p>';
  return `${speciesRewards(row,options)}<h4>Equipment drops</h4>${row.loot.length?row.loot.map(lootGroupMarkup).join(''):'<p>No known equipment drops for this encounter.</p>'}`;
}
