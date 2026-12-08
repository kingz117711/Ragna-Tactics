import {MAPS,JOBS,GEAR_ITEMS,classBuilds,mapLevels} from '../src/data.js';
import {canEquipGear} from '../src/sim.js';
import {progressionLootPool} from '../src/progression-loot.js';
import {PROGRESSION_WEAPONS,progressionWeaponFamilyFor,progressionWeaponPreference} from '../src/progression-weapons.js';
import {PROGRESSION_SETS} from '../src/progression-sets.js';

const tiers=[90,115,140],indexes=Object.keys(MAPS).filter(id=>!MAPS[id].boss);
const fields=Object.fromEntries(tiers.map(level=>[level,indexes.filter(id=>{
  const challenge=mapLevels(id)?.[1];return Number.isFinite(challenge)&&progressionLootPool(challenge)===progressionLootPool(level);
})]));
const rows=[];
for(const job of Object.keys(JOBS)){
  const builds=job==='novice'?[{id:'novice'}]:classBuilds(job);
  for(const build of builds){
    const family=progressionWeaponFamilyFor(build),preferred=progressionWeaponPreference(build);
    const routes=family==='unarmed'?[]:tiers.map(level=>{
      const id='progression_'+family+'_'+level,item=PROGRESSION_WEAPONS[id];
      return {level,id,item:item?.name??null,equippable:canEquipGear(job,id,level),matchesKind:!preferred||preferred===item?.kind,drops:progressionLootPool(level).includes(id),fields:fields[level].length};
    });
    rows.push({job,preset:build.id,family,preferred,routes});
  }
}
const issues=rows.flatMap(row=>row.routes.filter(x=>!(x.equippable&&x.matchesKind&&x.drops&&x.fields)).map(x=>({job:row.job,preset:row.preset,...x})));
const sets=PROGRESSION_SETS.map(s=>{
  const level=s.requires[0].value;
  return {id:s.id,level,pieces:s.items.length,drop:s.items.every(id=>GEAR_ITEMS[id]&&progressionLootPool(level).includes(id)),fields:fields[level].length};
});
console.log(JSON.stringify({jobs:Object.keys(JOBS).length,presets:rows.length,tiers,fields,issues,sets,
  ...(process.argv.includes('--full')?{rows}:{})},null,2));
