import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS} from '../src/data.js';
import {katarHandlingPercent} from '../src/katar-handling.js';
import {createGame,stats,refineBonuses} from '../src/sim.js';
test('katar scales from 8% to 32% physical ATK only while equipped',()=>{
 const c=createGame(177).characters[0], key='armory_weapon_katar_150';
 Object.assign(c,{job:'guillotineCross',level:150,skills:{katar_mastery:10},attributes:{str:99,agi:75,dex:42,luk:80},gear:{weapon:{uid:'w',itemId:key,refine:20,affixes:[],cards:[]}}});
 const kat=stats(c);
 assert.equal(GEAR_ITEMS[key].kind,'Katar');
 assert.equal(kat.atk,Math.round((kat.statusAtk+kat.equipAtk)*1.32));
 assert.equal(kat.matk,kat.statusMatk+kat.equipMatk);
 c.gear.weapon.refine=10;
 const early=stats(c);
 assert.equal(early.atk,Math.round((early.statusAtk+early.equipAtk)*1.08));
 c.gear.weapon.refine=17;
 const midpoint=stats(c);
 assert.equal(midpoint.atk,Math.round((midpoint.statusAtk+midpoint.equipAtk)*1.248));
 c.gear.weapon.refine=20;
 c.gear.weapon.itemId='armory_weapon_dagger_150';
 const dag=stats(c);
 assert.equal(dag.atk,dag.statusAtk+dag.equipAtk);
 assert.equal(refineBonuses(c.gear.weapon).atk,700);
 c.gear.weapon.itemId=key;
 assert.deepEqual(stats(c),kat);
});

test('shared katar help values match the stat at capped and ordinary ranks',()=>{
 const katar=GEAR_ITEMS.armory_weapon_katar_150, dagger=GEAR_ITEMS.armory_weapon_dagger_150;
 assert.equal(katarHandlingPercent(katar,0),8);
 assert.equal(katarHandlingPercent(katar,10),8);
 assert.ok(Math.abs(katarHandlingPercent(katar,11)-10.4)<1e-9);
 assert.ok(Math.abs(katarHandlingPercent(katar,19)-29.6)<1e-9);
 assert.equal(katarHandlingPercent(katar,20),32);
 assert.equal(katarHandlingPercent(katar,80),32);
 assert.equal(katarHandlingPercent(dagger,20),0);
});
