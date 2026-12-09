import test from 'node:test';
import assert from 'node:assert/strict';
import {gearStatDeltaMarkup} from '../src/gear-stat-deltas.js';
import {createGame,stats} from '../src/sim.js';
const unit={...createGame(33).characters[0],job:'archBishop',level:140,jobLevel:50,attributes:{int:80,dex:60,vit:40},gear:{}};
for(const [role,expected,decreases] of [
 ['keenstrike',['Crit chance +8%','Skill crit chance +8%','Crit damage +18%'],['Crit chance -8%','Skill crit chance -8%','Crit damage -15.3%']],
 ['spellburst',['Magic damage +13%'],['Magic damage -11.5%']],
 ['mercywell',['Healing +8%','SP recovery +0.08/s'],['Healing -7.4%','SP recovery -0.08/s']],
])test('gear comparison shows numerical effects when completing or breaking '+role,()=>{
 const make=piece=>({itemId:`progression_140_${role}_${piece}`,refine:0});
 const partial={...unit,gear:{accessory1:make('ring')}};
 const complete={...partial,gear:{...partial.gear,accessory2:make('pendant')}};
 const before=stats(partial),after=stats(complete);
 const gains=gearStatDeltaMarkup(before,after),losses=gearStatDeltaMarkup(after,before);
 for(const text of expected){
  assert.ok(gains.includes(text),gains);

 }
 for(const text of decreases)assert.ok(losses.includes(text),losses);
 assert.doesNotMatch(gains,/No change/);
 assert.doesNotMatch(losses,/No change/);
});
test('unchanged or incomplete comparisons do not invent temporary damage bonuses',()=>{
 assert.equal(gearStatDeltaMarkup({atk:100},{atk:100,crit:.02}),'<span>No change in primary combat stats</span>');
 assert.match(gearStatDeltaMarkup({def:50},{def:55}),/DEF \+5/);
});
