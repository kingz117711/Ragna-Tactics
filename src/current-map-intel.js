import { MAPS, MONSTERS, EQUIPMENT, GEAR_ITEMS, gearIconPath, mapLevels, monsterLevel } from './data.js';
import { fieldMvpForMap } from './field-mvp.js';
import { legacyFieldArmamentAvailable, regionalGearPool, FIELD_MVP_GEAR_POOLS } from './field-loot-policy.js';
import { armoryTierForMap, armoryLootPool } from './armory.js';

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
    if (!resident.has(key)) resident.set(key,{ id:mob.kind, kind, name:definition.name, level:monsterLevel(mob) });
  }
  const mobs = [...resident.values()].sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind)||a.name.localeCompare(b.name));
  const loot = [];
  const add = (title, note, ids) => {
    const items = [...new Set(ids)].filter(id=>GEAR_ITEMS[id]||EQUIPMENT[id]);
    if (items.length) loot.push({title,note,items});
  };
  if (mobs.some(mob=>mob.kind!=='fieldMvp')) {
    add('Shared field drops','Any local monster except a roaming field MVP can roll these. Ordinary enemies drop them less often.',regionalGearPool(mapId));
    if (legacyFieldArmamentAvailable(mapId)) add('Relic drops','Any local monster except a roaming field MVP can roll these.', ['iron','guard']);
  }
  for (const id of [...new Set(mobs.filter(mob=>mob.kind!=='fieldMvp').map(mob=>mob.id))]) {
    const def = MONSTERS[id];
    if (def.gearDrop?.chance>0) add(def.name,'Extra drops specific to this monster.',def.gearDrop.pool);
  }
  if (mobs.some(mob=>mob.kind==='fieldMvp')) {
    const enc=fieldMvpForMap(mapId);
    if (enc) add(enc.name+' · Field MVP','Eligible first clear guarantees a gear roll from this pool; repeats have a 25% gear roll.',FIELD_MVP_GEAR_POOLS[enc.id]??[]);
  }
  if (mobs.some(mob=>mob.kind==='boss'&&mob.id==='baphomet')) {
    add('Baphomet · First clear','One-time expedition reward.', ['sanctuary']);
  }
  if (armory) {
    const tiers=new Map();
    for (const row of mobs) {
      if (map.boss&&row.kind!=='boss') continue;
      const tier=armoryTierForMap(mapId,Math.max(row.level,mapLevels(mapId)?.[1]||0));
      if(!tiers.has(tier)) tiers.set(tier,new Set());
      tiers.get(tier).add(row.kind);
    }
    for (const [tier,kinds] of tiers) {
      add('Lv. '+tier+' armory drops',`${[...kinds].map(kind=>names[kind]).join(' / ')} · Items depend on your roster’s jobs.${kinds.has('boss')||kinds.has('fieldMvp')?' MVPs use this pool only when another gear reward was not collected.':''}`,armoryLootPool(tier,{forgeGear}));
    }
  }
  return {mobs,loot};
}

export function currentMapIntelMarkup(mapId, field, options) {
  const {mobs,loot}=currentMapIntel(mapId,field,options);
  return `<div class="map-intel"><section aria-labelledby="map-intel-mobs">
    <h3 id="map-intel-mobs">Monsters</h3>
    ${mobs.length?`<ul class="map-intel-mobs">${mobs.map(({name,kind,level})=>`<li><strong>${esc(name)}</strong><small>Lv. ${level} · ${names[kind]}</small></li>`).join('')}</ul>`:'<p>No monsters here.</p>'}
  </section><section aria-labelledby="map-intel-loot">
    <h3 id="map-intel-loot">Equipment drops</h3>
    ${loot.length?loot.map(({title,note,items},i)=>`<details ${i===0?'open':''}><summary>${esc(title)} <small>${items.length} items</small></summary>
      <p>${esc(note)}</p><ul class="map-intel-items">${items.map(id=>{
        const item=GEAR_ITEMS[id]??EQUIPMENT[id], icon=GEAR_ITEMS[id]&&gearIconPath(item);
        return `<li>${icon?`<img src="${esc(icon)}" alt="" width="22" height="22" loading="lazy">`:''}${esc(item.name)}</li>`;
      }).join('')}</ul></details>`).join(''):'<p>No equipment drops here.</p>'}
  </section></div>`;
}
