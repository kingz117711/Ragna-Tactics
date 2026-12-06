import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS, STEP, monsterMaxHp} from '../src/data.js';
import {command,createGame,stats,tick} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {onFloor,clearFloorLine} from '../src/dungeon-navigation.js';

const mapId='thanatos-tower';
const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
function fixture(){
  const s=createGame(712);
  for(const c of s.characters){c.job='knight';c.level=150;c.jobLevel=40;c.hp=stats(c).hp;}
  assert.equal(command(s,{type:'deploy',ids:s.characters.map(c=>c.id),mapId}),null);
  const map=s.maps[mapId], boss=map.monsters.find(m=>m.kind===MAPS[mapId].monster);
  const c=s.characters[0]; for(const v of s.characters)Object.assign(v,{order:'hold',x:boss.x,y:boss.y,attackTimer:100});
  boss.timer=100;
  assert.equal(command(s,{type:"focus",ids:s.characters.map(c=>c.id),targetId:boss.id}),null);
  return {s,map,boss,c};
}
function step(s,n) {
  let hits=0;
  for(let i=0;i<n;i++){
    const next=s.nextId;
    tick(s,STEP,{idleMaps});
    hits+=s.effects.filter(e=>e.id>=next&&e.kind==='boss-hit'&&e.mapId===mapId).length;
  }
  return hits;
}
function warning(s,map){
  for(let i=0;i<Math.ceil(10/STEP)&&!map.telegraph;i++)step(s,1);
  assert.ok(map.telegraph,JSON.stringify({timer:map.bossTimer,boss:map.monsters[0].kind,alive:map.monsters[0].hp,characters:s.characters.map(c=>[c.mapId,c.hp,c.status])}));
  return map.telegraph;
}
test('Thanatos alternates a marked center rupture with a hollow ring; center no longer avoids both',()=>{
  const {s,map,boss,c}=fixture();
  const first=warning(s,map);
  assert.equal(first.innerRadius,undefined);
  assert.equal(first.x,c.x);
  assert.ok(first.remaining>=3);
  assert.ok(step(s,Math.ceil(first.remaining/STEP)+1)>=1);
  const second=warning(s,map);
  assert.equal(second.innerRadius,3);
  assert.equal(second.radius,8);
  assert.ok(Math.hypot(c.x-second.x,c.y-second.y)<second.innerRadius);
  assert.equal(step(s,Math.ceil(second.remaining/STEP)+1),0);
  boss.hp=monsterMaxHp(boss)*.45;
  const third=warning(s,map);
  assert.equal(third.innerRadius,undefined);
  assert.equal(third.duration,2.9);
  const reread=decodeSave(encodeSave(s,100000),100000);
  assert.ok(reread.state,'existing save reader can reopen a telegraph');
});
test('manual Move can escape the first mark before it applies damage',()=>{
  const {s,map,c}=fixture();
  const first=warning(s,map);
  const [other]=s.characters.filter(v=>v!==c);
  other.mapId=null;other.status='camp';
  const point=Array.from({length:32},(_,i)=>({
    x:first.x+Math.cos(i*Math.PI/16)*(first.radius+1.2),
    y:first.y+Math.sin(i*Math.PI/16)*(first.radius+1.2),
  })).find(p=>onFloor(mapId,p)&&clearFloorLine(mapId,c,p));
  assert.ok(point);
  assert.equal(command(s,{type:'move',ids:[c.id],point}),null);
  assert.equal(step(s,Math.ceil(first.remaining/STEP)+1),0);
  assert.ok(Math.hypot(c.x-first.x,c.y-first.y)>first.radius);
});
