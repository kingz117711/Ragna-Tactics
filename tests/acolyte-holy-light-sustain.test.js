import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick} from '../src/sim.js';
import {STEP,SKILLS,MAPS} from '../src/data.js';
import {skillSp} from '../src/skills.js';

test('Holy Light has an Acolyte-only SP discount that keeps rank scaling',()=>{
  for(const [id,job,rank,expected] of [
    ['holy_light','acolyte',1,5],['holy_light','acolyte',4,8],['holy_light','acolyte',10,14],
    ['holy_light','priest',1,11],['holy_light','monk',4,14],['heal','acolyte',1,7],
    ['blessing','acolyte',1,11],['asura_strike','monk',1,SKILLS.asura_strike.sp],
  ])assert.equal(skillSp(id,rank,job),expected);
});
function field(job='acolyte',rank=1){
  const s=createGame(41),[c]=s.characters,mapId='meadow',base={mapId,ids:[c.id]},send=(type,args={})=>command(s,{...base,type,...args});
  Object.assign(c,{job,level:20,jobLevel:13,skills:{holy_light:rank,heal:1},gear:{},
    attributes:{int:20},activeSkill:'holy_light',activeSkills:['holy_light'],autoBuffs:[],autoBuffEnabled:false});
  assert.equal(send('deploy'),null);
  const stat=stats(c);
  Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stat.hp,sp:stat.sp,order:'hold',attackTimer:999,
    autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false,spPotionAt:0}});
  const m=s.maps[mapId].monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  Object.assign(m,{x:-81,y:-36,home:{x:-81,y:-36},hp:5000,timer:999,stopped:999});
  s.maps[mapId].monsters=[m];s.effects=[];
  assert.equal(send('manual-hotbar-slot',{slot:0,skillId:'holy_light'}),null);
  return {s,c,m,send};
}
test('actual manual hotbar consumes exactly 5 SP, damages the target and keeps cooldown',()=>{
  const {s,c,m,send}=field(),cast=()=>send('manual-skill',{targetId:m.id,skillId:'holy_light'});
  c.sp=4;assert.equal(cast(),'Not enough SP.');assert.equal(c.sp,4);assert.equal(m.hp,5000);
  c.sp=5;assert.equal(cast(),null);assert.equal(c.sp,0);assert.ok(m.hp<5000);assert.equal(c.skillTimers.holy_light,4.3);
  assert.equal(s.effects.filter(e=>e.castName?.label==='Holy Light').length,1);
});
test('actual Priest and Monk inherited hotbar casts still require and spend 11 SP',()=>{
  for(const job of ['priest','monk']){
    const {c,send,m}=field(job),cast=()=>send('manual-skill',{targetId:m.id,skillId:'holy_light'});
    c.sp=10;assert.equal(cast(),'Not enough SP.');assert.equal(c.sp,10);
    c.sp=11;assert.equal(cast(),null);assert.equal(c.sp,0);
  }
});

test('Auto Battle can start a Holy Light cast below the old minimum, but never a free one',()=>{
  const {s,c,m}=field();c.sp=5;c.attackTimer=0;c.tactics.autoSkill=true;c.order='farm';
  c.targetId=m.id;c.autoBattle={...c.autoBattle,enabled:true,radius:10,wholeMap:false};
  const idleMaps=new Set(Object.keys(MAPS).filter(k=>k!=='meadow'));
  for(let i=0;i<4;i++)tick(s,STEP,{idleMaps});
  assert.ok(s.effects.some(e=>e.castName?.label==='Holy Light'));
  assert.ok(c.sp<1,'the actual automatic cast consumes SP');
});
