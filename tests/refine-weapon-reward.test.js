import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick,refineBonuses} from '../src/sim.js';
import {MAPS,STEP} from '../src/data.js';
const item=(itemId,refine,uid=itemId)=>({itemId,refine,uid,affixes:[],cards:[]});
function sample(job,level,gear,attributes){
 const s=createGame(177),c=s.characters[0],mapId='meadow';
 Object.assign(c,{job,level,gear,attributes,autoBuffEnabled:false});
 c.tactics.autoSkill=false;c.hp=stats(c).hp;c.sp=stats(c).sp;
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 const map=s.maps[mapId],enemy=map.monsters.find(m=>!m.isMiniBoss&&!m.isElite&&!m.isFieldMvp);
 Object.assign(c,{x:enemy.x,y:enemy.y,home:{x:enemy.x,y:enemy.y}});
 map.monsters=[enemy]; enemy.hp=1e8; enemy.timer=1e7;
 assert.equal(command(s,{type:'focus',ids:[c.id],targetId:enemy.id}),null);
 const idleMaps=new Set(Object.keys(MAPS).filter(v=>v!==mapId));
 for(let n=0;n<200;n++)tick(s,STEP,{effects:false,idleMaps});
 return {rank:gear.weapon.refine,swings:c.attackSwing,damage:1e8-enemy.hp};
}
test('rank rewards strictly increase without changing armor or boosting the second dagger twice',()=>{
 let previous=0;
 for(let rank=1;rank<=20;rank++){
  const weapon=item('armory_weapon_dagger_150',rank);
  const main=refineBonuses(weapon);
  assert.ok(main.atk>previous);
  assert.equal(main.atk,main.matk);
  previous=main.atk;
 }
 assert.equal(refineBonuses(item('armory_weapon_dagger_150',20),{offhand:true}).atk,340);
 assert.equal(refineBonuses(item('armory_weapon_dagger_150',20)).atk,700);
 assert.equal(refineBonuses(item("progression_dagger_140",10)).atk,224);
 assert.equal(refineBonuses(item("progression_dagger_140",17)).atk,451);
 assert.deepEqual(refineBonuses(item('armory_set_150_guard_armor',20)),{atk:0,matk:0,def:60});
});
test('main-hand refine raises basic damage at the same swing cadence',()=>{
 for(const [job,level,key,attributes] of [['archer',45,'bow',{dex:55,agi:24}],['guillotineCross',150,'armory_weapon_dagger_150',{str:99,agi:95,dex:49,luk:40}]]){
  const ranks=level===45?[0,4,7,10]:[0,4,7,10,17,20];
  const data=ranks.map(rank=>sample(job,level,{weapon:item(key,rank),...(level===150?{offhand:item(key,10,'off')}:{} )},attributes));
  assert.ok(data.every(d=>d.swings===data[0].swings&&d.swings>0));
  assert.ok(data.every((d,i)=>i===0 ? d.damage>0 : d.damage>data[i-1].damage));
  console.log(JSON.stringify({job,level,data}));
 }
});
