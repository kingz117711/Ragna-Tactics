import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manualVolleyPaintEffects as filter} from '../src/manual-volley-beats.js';
import {volleyDamageFloats} from '../src/multi-hit-presentation.js';
const event=(age,extras={})=>({id:7,mapId:'meadow',life0:1.5,life:1.5-age,damageVolley:{skillId:'double_strafe',targets:[{x:0,y:0,packets:[{index:0,damage:9},{index:1,damage:12}]}]},...extras});
const rows=(effect,remainder)=>volleyDamageFloats(effect).filter(e=>e.life>remainder&&e.life0-e.life+remainder>=e.delay).map(e=>[e.kind,e.lane??0,e.text]);
test('normal timing is untouched and second hit stays ahead of total',()=>{
 const seen=new Map();for(const age of [.12,.21,.39,.58]){
  const e=event(age);assert.equal(filter([e],'meadow',.005,seen)[0],e);
 }
});
test('a skipped frame cannot merge the first or second visible beat with the total',()=>{
 const seen=new Map();
 for(const [age,expected] of [[.63,[['skill-slice',-1.65,'9']]],[.81,[['skill-slice',-1.65,'9'],['skill-slice',1.65,'12']]],[.96,[['skill-total',0,'21']]]]){
  const e=event(age);assert.deepEqual(rows(filter([e],'meadow',.02,seen)[0],.02),expected);assert.equal(e.life,1.5-age);
 }
});
test('expired, off-map and one-hit events get no replay or false second hit',()=>{
 const seen=new Map();filter([event(.2)],'meadow',0,seen);
 const old=event(1.5),other=event(.65,{mapId:'payon'}),single=event(.65,{id:8});
 single.damageVolley.targets[0].packets.pop();
 for(const e of [old,other,single])assert.equal(filter([e],'meadow',0,seen)[0],e);
 assert.equal(seen.size,0);
});
