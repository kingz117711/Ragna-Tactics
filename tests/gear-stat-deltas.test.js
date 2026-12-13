import test from 'node:test';
import assert from 'node:assert/strict';
import {gearStatDeltaMarkup} from '../src/gear-stat-deltas.js';
import {createGame,stats} from '../src/sim.js';
const unit={...createGame(33).characters[0],job:'archBishop',level:150,jobLevel:50,attributes:{int:80,dex:60,vit:40},gear:{}};
for(const [itemId,gain,loss] of [
 ['armory_trinket_140_trinket2','Accessory move speed +5%','Accessory move speed -5%'],
 ['armory_trinket_150_trinket1','Damaging skills +4%','Damaging skills -4%'],
 ['armory_trinket_150_trinket2','Crit damage +5%','Crit damage -4.8%'],
])test('gear comparison shows real gains and losses for '+itemId,()=>{
 const equipped={...unit,gear:{accessory1:{itemId,uid:'trinket',refine:0,affixes:[],cards:[]}}};
 const before=stats(unit),after=stats(equipped);
 const gains=gearStatDeltaMarkup(before,after),losses=gearStatDeltaMarkup(after,before);
 assert.ok(gains.includes(gain),gains);assert.ok(losses.includes(loss),losses);
});
test('unchanged or incomplete comparisons do not invent temporary damage bonuses',()=>{
 assert.equal(gearStatDeltaMarkup({atk:100},{atk:100,crit:.02}),'<span>No change in primary combat stats</span>');
 assert.match(gearStatDeltaMarkup({def:50},{def:55}),/DEF \+5/);
});
