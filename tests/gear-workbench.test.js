import {test} from 'node:test';
import assert from 'node:assert/strict';
import { collectGearWorkbench, invalidateGearWorkbench, newGearFilters, GEAR_GROUPS_PER_PAGE, GEAR_ROLLS_PER_PAGE } from '../src/gear-workbench.js';
const hero={job:'thief',level:25,buildId:'thief-assassin',gear:{}};
const roll=(uid,itemId,refine=0,affixes=[])=>({uid,itemId,refine,affixes,cards:[]});
const collect=(c,items,filters={})=>collectGearWorkbench(c,items,{slot:'weapon',...filters});
test('recommended and useful refined weapons lead while incompatible items are last',()=>{
 const items=[roll('g1','bow',20),roll('g2','knife',0),roll('g3','knife',7,[{id:'mighty',value:7}]),roll('g4','rod',9),roll('g5','eden_dagger_ii_13051',12)];
 const model=collect(hero,items);
 assert.deepEqual(model.groups[0].rows.map(r=>r.instance.uid),['g3','g2']);
 assert.equal(model.selection.instance.uid,'g3');
 assert.deepEqual(model.unavailable.map(x=>x.rows[0].reason).sort(),['Not wearable by this job.','Requires Base Lv. 40.']);
 assert.equal(model.groups[1].item.name,'Bow');
});
test('off-hand dependencies are explained and incompatible slot candidates are excluded',()=>{
 const gx={job:'guillotineCross',level:140,gear:{}}, inventory=[roll('g1','knife'),roll('g2','bow'),roll('g3','guard')];
 const initial=collect(gx,inventory,{slot:'offhand'});
 assert.equal(initial.groups.length,0);
 assert.equal(initial.unavailable[0].rows[0].reason,'Equip a main-hand dagger without a shield.');
 assert.equal(initial.count,1);
 gx.gear.weapon=roll('g9','knife');
 const ready=collect(gx,inventory,{slot:'offhand'});
 assert.equal(ready.selection.target,'offhand');
});
test('a 2,653 item bag is grouped, paged, searchable by roll, and unchanged',()=>{
 const bag=Array.from({length:2653},(_,i)=>roll('g'+i,'knife',i%11,i===0?[{id:'mighty',value:8}]:[]));
 const json=JSON.stringify(bag);
 const first=collect(hero,bag);
 assert.equal(first.count,2653);
 assert.equal(first.groups.length,1);
 assert.equal(first.rolls.length,GEAR_ROLLS_PER_PAGE);
 assert.ok(first.groups.length<=GEAR_GROUPS_PER_PAGE);
 assert.notEqual(first.rolls.at(-1).instance.uid,collect(hero,bag,{rollPage:1}).rolls[0].instance.uid);
 const search=collect(hero,bag,{query:'knife atk'});
 assert.equal(search.count,1);
 assert.equal(search.selection.instance.uid,'g0');
 assert.equal(JSON.stringify(bag),json);
});
test('a same-length gear mutation refreshes rank on command invalidation',()=>{
 const bag=[roll('g1','knife',2),roll('g2','knife',0)];
 assert.equal(collect(hero,bag).selection.instance.uid,'g1');
 bag[1].refine=8;
 invalidateGearWorkbench();
 assert.equal(collect(hero,bag).selection.instance.uid,'g2');
});
test('All gear uses the real replacement slot rather than comparing armor to weapons',()=>{
 const bag=[roll('g1','cotton_shirt'),roll('g2','knife')];
 const model=collect(hero,bag,{scope:'all',query:'shirt'});
 assert.equal(model.selection.target,'armor');
});

test('duplicate items start collapsed in the UI and still recommend the strongest copy',()=>{
 const bag=[roll('g1','knife'),roll('g2','knife',7)];
 const filters=newGearFilters();
 const initial=collect(hero,bag,filters);
 assert.equal(initial.groups.length,1);
 assert.equal(initial.rolls.length,0);
 assert.equal(initial.selection.instance.uid,'g2');
 const expanded=collect(hero,bag,{...filters,open:initial.groups[0].key});
 assert.equal(expanded.rolls.length,2);
});
