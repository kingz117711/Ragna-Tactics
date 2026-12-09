import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,tick} from '../src/sim.js';
import {STEP} from '../src/data.js';

function acquire(x1,x2,secondTank=false){
 const s=createGame(184),[a,b]=s.characters,mapId='forest';
 assert.equal(command(s,{type:'deploy',ids:[a.id,b.id],mapId}),null);
 const field=s.maps[mapId],m=field.monsters.find(v=>v.kind==='willow'&&!v.isElite&&!v.isMiniBoss);
 field.monsters=[m];
 const {x,y}=m;
 Object.assign(m,{home:{x,y},targetId:null,timer:120});
 for(const [c,dx] of [[a,x1],[b,x2]]){
   Object.assign(c,{job:c===b&&secondTank?'crusader':'thief',buildId:c===b&&secondTank?'crusader-shield':'thief-assassin',
    x:x+dx,y,home:{x:x+dx,y},order:'hold',targetId:null,autoBuffEnabled:false});
   c.tactics={...c.tactics,autoSkill:false};
   c.autoBattle={...c.autoBattle,enabled:false,standing:true};
 }
 tick(s,STEP,{idleMaps:new Set(Object.keys(s.maps).filter(id=>id!==mapId))});
 return m.targetId;
}

test('an in-range tank beats a nearer DPS for a fresh target',()=>assert.equal(acquire(1,3,true),'c2'));
test('an out-of-range tank does not pull a monster from a nearby DPS',()=>assert.equal(acquire(1,9,true),'c1'));
test('no tank: choose the nearer target, then preserve roster order for equal distance',()=>{
 assert.equal(acquire(3,1),'c2');
 assert.equal(acquire(2,-2),'c1');
});
