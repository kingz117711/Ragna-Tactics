// Availability audit for the armory ladder: for every job and preset, does the
// preset's own weapon family exist at every rung, can that job equip it, and is
// it actually reachable from a field of that band? Run from anywhere:
//   node scripts/audit-progression-gear.mjs [--full]
import {MAPS,JOBS,GEAR_ITEMS,classBuilds,mapLevels} from '../src/data.js';
import {canEquipGear} from '../src/sim.js';
import {ARMORY,ARMORY_SETS,ARMORY_TIER_LEVELS,armoryLootPool,armoryTierForMap,
  armoryFamilyFor,armoryWeaponPreference} from '../src/armory.js';

const tiers=ARMORY_TIER_LEVELS;
const fields=Object.fromEntries(tiers.map(tier=>[tier,Object.keys(MAPS)
  .filter(id=>!MAPS[id].boss&&armoryTierForMap(id,mapLevels(id)?.[1]??0)===tier)]));
const rows=[];
for(const job of Object.keys(JOBS)){
  const builds=job==='novice'?[{id:'novice'}]:classBuilds(job);
  for(const build of builds){
    const family=armoryFamilyFor(build),preferred=armoryWeaponPreference(build);
    const routes=family==null?[]:tiers.map(tier=>{
      const id=`armory_weapon_${family}_${tier}`,item=ARMORY[id];
      return {tier,id,item:item?.name??null,
        equippable:canEquipGear(job,id,tier),
        matchesKind:!preferred||preferred===item?.kind,
        drops:armoryLootPool(tier).includes(id),
        fields:fields[tier].length};
    });
    rows.push({job,preset:build.id,family,preferred,routes});
  }
}
const issues=rows.flatMap(row=>row.routes
  .filter(x=>!(x.equippable&&x.matchesKind&&x.drops&&x.fields))
  .map(x=>({job:row.job,preset:row.preset,...x})));
const sets=ARMORY_SETS.map(s=>{
  const tier=s.requires[0].value;
  return {id:s.id,tier,pieces:s.items.length,
    drop:s.items.every(id=>GEAR_ITEMS[id]&&armoryLootPool(tier).includes(id)),
    fields:fields[tier].length};
});
console.log(JSON.stringify({jobs:Object.keys(JOBS).length,presets:rows.length,tiers,tierFields:fields,issues,sets,
  ...(process.argv.includes('--full')?{rows}:{})},null,2));
if(issues.length){process.exitCode=1;}
