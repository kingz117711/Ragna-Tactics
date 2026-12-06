import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP} from '../src/data.js';
import {command,createGame,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

test('SP potion threshold survives order preset and reload',()=>{
  const s=createGame(41),c=s.characters[0],ids=[c.id];
  assert.equal(command(s,{type:'tactic-config',ids,key:'spPotionAt',value:.4}),null);
  assert.equal(command(s,{type:'tactic',ids,tactic:'aggressive'}),null);
  assert.equal(c.tactics.spPotionAt,.4);
  const restored=decodeSave(encodeSave(s)).state;
  assert.equal(restored.characters[0].tactics.spPotionAt,.4);
});
test('automatic Double Strafe respects catalog cooldown and does not spend twice',()=>{
 const s=createGame(41),c=s.characters[0],mapId='meadow', ids=[c.id];
 Object.assign(c,{job:'archer',level:35,jobLevel:24,attributes:{dex:62,agi:28},skills:{double_strafe:8},activeSkills:['double_strafe'],activeSkill:'double_strafe',autoBuffs:[],autoBuffEnabled:false});
 assert.equal(command(s,{type:'deploy',ids,mapId}),null);
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',home:{x:c.x,y:c.y}});
 c.autoBattle.standing=true;
 const target=s.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 Object.assign(target,{x:c.x+1,y:c.y,hp:1e9,timer:1e6});
 s.maps[mapId].monsters=[target];
 const idleMaps=new Set(Object.keys(MAPS).filter(k=>k!==mapId));
 const times=[];
 for (let n=0;n<100;n++){
   const prior=s.nextId;
   tick(s,STEP,{idleMaps});
   for(const effect of s.effects)if(effect.id>=prior&&effect.castName?.casterId===c.id&&effect.castName.label==='Double Strafe')times.push(s.time);
 }
 assert.ok(times.length>=2);
 assert.ok(times.length<=4,times.join(', '));
 assert.ok(times.every((t,i)=>i===0||t-times[i-1]>=2.99),times.join(', '));
});
