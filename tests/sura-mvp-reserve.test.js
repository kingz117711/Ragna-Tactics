import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP} from '../src/data.js';
import {createGame,command,stats,tick} from '../src/sim.js';

function fight(mapId,{build='sura-asura',manual=false}={}){
  const s=createGame(712),c=s.characters[0];
  Object.assign(c,{job:'sura',level:150,jobLevel:50,attributes:{str:99,int:85,dex:47,luk:35},
    skills:{asura_strike:5,sr_knuckle_arrow:5},activeSkills:['asura_strike','sr_knuckle_arrow'],
    activeSkill:'asura_strike',buildId:build,autoBuffs:[],autoBuffEnabled:false,
    gear:{weapon:{uid:'reserved',itemId:'progression_knuckle_140',refine:10,affixes:[],cards:[]}}});
  const st=stats(c);
  c.hp=st.hp;c.sp=st.sp*.28;
  const ally=s.characters[1];ally.job="swordsman";ally.level=150;ally.autoBattle.enabled=false;ally.tactics.autoSkill=false;
  const ids=[c.id,ally.id];assert.equal(command(s,{type:"party",ids}),null);
  assert.equal(command(s,{type:"deploy",ids,mapId}),null);
  const enemy=s.maps[mapId].monsters.find(m=>m.kind===MAPS[mapId].monster);
  Object.assign(c,{x:enemy.x,y:enemy.y,home:{x:enemy.x,y:enemy.y},skillTimers:{asura_strike:1}});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:enemy.id}),null);
  if(manual)assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId:'sr_knuckle_arrow',targetId:enemy.id}),null);
  else tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(id=>id!==mapId))});
  return {c,s};
}
test('Sura auto holds offensive filler for MVP Asura; normal field and manual casts are unchanged',()=>{
  const {c,s}=fight('thanatos-tower');
  assert.equal(c.skillTimers.sr_knuckle_arrow,undefined);
  assert.ok(c.sp>=stats(c).sp*.28);
  const normal=fight('meadow');
  assert.ok(normal.c.skillTimers.sr_knuckle_arrow>0);
  const chosen=fight('thanatos-tower',{manual:true});
  assert.ok(chosen.c.skillTimers.sr_knuckle_arrow>0);
  const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!=='thanatos-tower'));
  for(let n=0;n<12;n++)tick(s,STEP,{idleMaps});
  assert.ok(s.effects.some(e=>e.castName?.label==='Asura Strike'));
});
