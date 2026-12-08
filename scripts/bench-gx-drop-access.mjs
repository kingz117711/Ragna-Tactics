import {canEquipGear} from '../src/sim.js';
import {progressionLootPool,progressionLootItem,PROGRESSION_DROP_CHANCE} from '../src/progression-loot.js';
const roles={gxSolo:['guillotineCross'],mixedTeam:['guillotineCross','runeKnight','archBishop','warlock','ranger']};
const stats={};
for(const [name,jobs] of Object.entries(roles)){
 const compatible=id=>jobs.some(job=>canEquipGear(job,id,150));
 const pool=progressionLootPool(140).filter(compatible);
 const dagger='progression_dagger_140',katar='progression_katar_140';
 if(!pool.includes(dagger)||!pool.includes(katar))throw Error('Missing GX weapon');
 // Conditional on a successful progression roll; the production award selects
 // uniformly from all unowned compatible item IDs, then uniformly on repeats.
 const n=pool.length, first=(n+1)/2, second=n+n;
 const medianSecond=n+Math.ceil(Math.log(.5)/Math.log(1-1/n));
 const p90Second=n+Math.ceil(Math.log(.1)/Math.log(1-1/n));
 // Runtime witness: first-clear simulation guarantees a progression result
 // so we can verify the unique-first ordering with the exact picker.
 const owned=new Set();
 for(let i=0;i<n;i++){
  const id=progressionLootItem({challenge:140,rank:'boss',first:true,key:name+i,compatible,owned:()=>owned});
  if(owned.has(id))throw Error('Duplicate before pool exhausted: '+id);
  owned.add(id);
 }
 stats[name]={compatible:n,meanGearEventsFirstKatarOrDagger:first,meanGearEventsSecondSameDagger:second,
  medianGearEventsSecondSameDagger:medianSecond,p90GearEventsSecondSameDagger:p90Second};
}
console.log(JSON.stringify({model:'successful progression gear events; empty collection, all compatible drops retained, no player time or boss encounter frequency assumed',rates:PROGRESSION_DROP_CHANCE,stats},null,2));
