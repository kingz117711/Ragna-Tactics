import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/data.js';
import { command, createGame, remainingManualRoute, stats, tick } from '../src/sim.js';

const mapId='meadow', ids=['c1'], idleMaps=new Set(Object.keys(MAPS).filter(k=>k!==mapId));
const frame=s=>tick(s,.1,{idleMaps});
function assassinFixture() {
  const s=createGame(41), c=s.characters[0];
  Object.assign(c,{job:'assassin',level:50,jobLevel:30,attributes:{str:40,agi:45,dex:50},skills:{},activeSkills:[],activeSkill:null,autoBuffs:[],autoBuffEnabled:false});
  assert.equal(command(s,{type:'deploy',ids,mapId}),null);
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,x:26,y:0,home:{x:0,y:0},attackTimer:0});
  c.tactics={...c.tactics,autoSkill:false,retreatAt:0};
  const target=s.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
  Object.assign(target,{x:27,y:0,hp:100000,home:{x:27,y:0},timer:100});
  s.maps[mapId].monsters=[target];
  return {s,c,target,focus:()=>command(s,{type:'focus',ids,mapId,targetId:target.id})};
}
test('an explicit melee click after roaming beyond the old home attacks on the very next tick',()=>{
  const {s,c,target,focus}=assassinFixture();
  const initial=target.hp;
  assert.equal(focus(),null);
  assert.deepEqual(c.home,{x:26,y:0});
  frame(s);
  assert.equal(c.targetId,target.id);
  assert.equal(c.status,'fighting');
  assert.ok(c.attackTimer>0);
  assert.ok(target.hp<initial||s.effects.some(e=>e.kind==="miss"),"attack resolved, even if it rolled a miss");
});
test('an explicit click supersedes a Move route without resetting the swing timer',()=>{
  const {s,c,target,focus}=assassinFixture();
  assert.equal(command(s,{type:'move',ids,mapId,point:{x:30,y:0}}),null);
  frame(s);
  assert.ok(c.destination);
  c.attackTimer=.4;
  const before=target.hp;
  assert.equal(focus(),null);
  assert.equal(c.destination,null);
  assert.deepEqual(remainingManualRoute(c),[]);
  assert.equal(c.attackTimer,.4);
  frame(s);
  assert.equal(target.hp,before);
  assert.equal(c.order,'focus');
  const anchor={...c.home};
  c.x+=1;
  assert.equal(focus(),null);
  assert.deepEqual(c.home,anchor,'reclick does not extend the same chase');
});
