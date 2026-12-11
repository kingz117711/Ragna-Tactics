import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame,command,stats} from '../src/sim.js';
import {SKILLS} from '../src/data.js';

test('the SP regen bonus starts after Base 10 and caps at Base 50',()=>{
 const c=createGame(41).characters[0];
 c.job='assassin';c.attributes={};c.skills={};c.gear={};
 c.level=10;const base=stats(c).regen;
 c.level=35;assert.ok(Math.abs(stats(c).regen-base-.5)<1e-9);
 c.level=50;assert.ok(Math.abs(stats(c).regen-base-.8)<1e-9);
 c.level=150;assert.ok(Math.abs(stats(c).regen-base-.8)<1e-9);
});
test('rank-ten Sonic Blow costs 9 and retains both damage hits and cooldown',()=>{
 const sonic=SKILLS.sonic_blow;
 const s=createGame(41), c=s.characters[0], ids=[c.id], mapId='sphinx-hall';
 Object.assign(c,{job:'assassin',level:50,jobLevel:32,skills:{sonic_blow:10},activeSkill:'sonic_blow',activeSkills:['sonic_blow']});
 assert.equal(command(s,{type:'deploy',ids,mapId}),null);
 const enemy=s.maps[mapId].monsters.find(m=>m.kind==='mummy');
 Object.assign(enemy,{hp:1000000,x:c.x,y:c.y});
 c.sp=23; s.seed=0;
 assert.equal(command(s,{type:'manual-hotbar-slot',ids,slot:0,skillId:'sonic_blow'}),null);
 assert.equal(command(s,{type:'manual-skill',ids,skillId:'sonic_blow',mapId,targetId:enemy.id}),null);
 assert.equal(c.sp,14);
 assert.equal(sonic.cooldown,5);
 assert.equal(sonic.hits,2);
});
