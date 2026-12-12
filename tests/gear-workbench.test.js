import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupEquipmentCopies} from '../src/equipment-display.js';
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
test('a 2,653 item bag is grouped, paged, not searchable by inactive rolls, and unchanged',()=>{
 const bag=Array.from({length:2653},(_,i)=>roll('g'+i,'knife',i%11,i===0?[{id:'mighty',value:8}]:[]));
 const json=JSON.stringify(bag);
 const first=collect(hero,bag);
 assert.equal(first.count,2653);
 assert.equal(first.groups.length,1);
 assert.equal(first.rolls.length,12);
 assert.equal(first.rolls.reduce((count,row)=>count+row.count,0),2653);
 assert.ok(first.groups.length<=GEAR_GROUPS_PER_PAGE);
 assert.equal(collect(hero,bag,{rollPage:1}).rollPage,0);
 const search=collect(hero,bag,{query:'knife atk'});
 assert.equal(search.count,0);
 assert.equal(JSON.stringify(bag),json);
});
test('distinct variants remain paginated and exact selected copy stays addressable',()=>{
 const bag=Array.from({length:GEAR_ROLLS_PER_PAGE+2},(_,i)=>roll('g'+i,'knife',i));
 bag.push({...bag[0],uid:'duplicate'});
 const model=collect(hero,bag,{rollPage:1,item:'duplicate'});
 assert.equal(model.rolls.length,2);
 assert.equal(model.selection.instance.uid,'duplicate');
 assert.equal(model.selection.count,2);
});
test('different inactive bonus rolls group without merging refine, socket stars, or enchant state',()=>{
 const old=roll('old','knife',0,[{id:'mighty',value:8}]);
 const legacy={...old,uid:'legacy',source:'field',affixes:[{id:'swift',value:4}]};
 const plain=roll('plain','knife');
 const groups=groupEquipmentCopies([old,legacy,plain,{...plain,uid:'refined',refine:1},
  {...plain,uid:'card0',cards:['poring']},{...plain,uid:'card1',cards:['poring'],cardStars:[1]},
  {...plain,uid:'enchanted',enchant:{applied:{normal:[]}}}]);
 assert.deepEqual(groups.map(copies=>copies.map(copy=>copy.uid)),[['old','legacy'],['plain'],['refined'],['card0'],['card1'],['enchanted']]);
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

const enchant=(n,special=null)=>({normal:[{id:'force',value:n},{id:'focus',value:n},{id:'reserve',value:Math.max(4,n)}],special});
const stored=(applied,pending=null)=>({version:1,misses:0,sequence:2,applied,pending});
test('workbench labels, filters and ranks accepted enchants, not a proposed roll',()=>{
 const a=roll('g1','knife'), b=roll('g2','knife'), c=roll('g3','knife');
 a.enchant=stored(enchant(3));
 b.enchant=stored(enchant(8,{id:'iron_force',rank:4}));
 c.enchant=stored(null,{sequence:2,guaranteed:false,result:enchant(8,{id:'razor_focus',rank:4})});
 const items=[a,b,c],before=JSON.stringify(items);
 const model=collect(hero,items,{open:'knife@weapon'});
 assert.deepEqual(model.rolls.map(r=>r.instance.uid),['g2','g1','g3']);
 assert.deepEqual(model.rolls[0].chips,['ATK +8','MATK +8','SP +8','Iron Force · Rank 4']);
 assert.deepEqual(model.rolls[2].chips,[]);
 assert.equal(collect(hero,items,{query:'Iron Force Rank 4'}).selection.instance.uid,'g2');
 assert.equal(collect(hero,items,{query:'Razor Focus'}).count,0);
 assert.equal(JSON.stringify(items),before);
});
test('an invalid enchant or legacy roll is not presented as an applied new enchant',()=>{
 const a=roll('g1','knife',0,[{id:'mighty',value:4}]), b=roll('g2','knife');
 a.enchant=stored(enchant(8,{id:'iron_force',rank:4}));
 b.enchant=stored(enchant(999,{id:'iron_force',rank:4}));
 const model=collect(hero,[a,b],{open:'knife@weapon'});
 assert.deepEqual(model.rolls[0].chips,[]);
 assert.deepEqual(model.rolls[1].chips,[]);
 assert.equal(collect(hero,[a,b],{query:'Iron Force'}).count,0);
});

test('skill names find the weapons that boost them',()=>{
 const model=collect({job:'guillotineCross',level:150,gear:{}},
   [roll('k','armory_weapon_katar_150'),roll('d','armory_weapon_dagger_150')],{query:'Sonic Blow'});
 assert.equal(model.count,1);
 assert.equal(model.selection.instance.uid,'k');
});
