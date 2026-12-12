import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,SKILLS,STEP} from '../src/data.js';
import {createGame,command,stats,tick,manualSkillAim,manualGroundReviewTarget} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {execFileSync} from 'node:child_process';
const report=JSON.parse(execFileSync(process.execPath,['scripts/audit-manual-edges-0217.mjs']));
const get=id=>report.cases.find(x=>x.id===id);
test('movement, detonation and no-eligible-mob previews reject the same input as cast, without paying',()=>{
 for(const id of ['ranger_warg_dash','sc_dimensional_door','ranger_detonator','so_vacuum','gen_illusion_doping']){
  const r=get(id);assert.ok(r.preview.error,id);assert.equal(r.error,r.preview.error,id);
  assert.equal(r.spConsumed,0,id);assert.equal(r.hpRemoved,0,id);assert.equal(r.changedPosition,false,id);
 }
});
test('the support zone uses the real pulse radius and does not show enemies',()=>{
 for(const id of ['so_warmer','epiclesis','cultivate_plant']){
  const r=get(id);assert.equal(r.preview.kind,'support',id);assert.equal(r.preview.radius,SKILLS[id].radius,id);
  assert.deepEqual(r.preview.ids,[],id);assert.ok(r.preview.allyIds.length,id);assert.equal(r.error,null,id);
 }
});
test('deployed legacy queued self-area casts keep the save and their remaining windup',()=>{
 for(const id of ['frost_nova','rolling_cutter']){
  const s=createGame(41),c=s.characters[0],def=SKILLS[id];
  Object.assign(c,{job:def.job,level:70,jobLevel:35,skills:{[id]:1},manualHotbar:[id,...Array(7).fill(null)]});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';
  c.cast={kind:'manual-skill',mapId:'meadow',skillId:id,skill:def.name,targetId:s.maps.meadow.monsters[0].id,remaining:.2,total:.35};
  const {state}=decodeSave(encodeSave(s));
  assert.equal(state.characters[0].cast.targetId,null,id);
  assert.equal(state.characters[0].cast.remaining,.2,id);
  assert.equal(manualSkillAim(state.characters[0],id),'self',id);
 }
});
test('all inherited active slots and passives keep prior eligibility',()=>{
 assert.deepEqual(report.pairing,{active:888,passive:273,failures:[]});
});

test('Detonator marks the armed owned trap, not the click point, and revalidates after consumption',()=>{
 const s=createGame(41),c=s.characters[0],mapId='meadow';
 Object.assign(c,{job:'ranger',level:90,jobLevel:55,skills:{cluster_bomb:5,ranger_detonator:5},manualHotbar:['cluster_bomb','ranger_detonator',...Array(6).fill(null)]});
 c.gear.weapon={itemId:'bow',refine:0,affixes:[],cards:[]};
 const issue=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 assert.equal(issue('deploy'),null);
 Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},order:'hold',attackTimer:90,hp:stats(c).hp,sp:stats(c).sp,autoBuffEnabled:false});
 c.tactics={...c.tactics,autoSkill:false};c.autoBattle={...c.autoBattle,enabled:false};
 const m=s.maps[mapId].monsters.find(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp&&!v.areaMob);
 Object.assign(m,{x:-76,y:-36,home:{x:-76,y:-36},hp:80000,timer:85,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
 s.maps[mapId].monsters=[m];
 const trap={x:-80,y:-36},click={x:-79.65,y:-36};
 assert.equal(issue('manual-skill',{skillId:'cluster_bomb',point:trap}),null);
 c.cooldown=0;
 const no=manualGroundReviewTarget(s,c,'ranger_detonator',click);
 assert.match(no.error,/armed traps/);
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
 for(let i=0;i<10;i++)tick(s,STEP,{idleMaps});
 c.cooldown=0;c.sp=stats(c).sp;m.x=-79.3;
 const shown=manualGroundReviewTarget(s,c,'ranger_detonator',click);
 assert.deepEqual(shown,{kind:'attack',point:trap,radius:2.9,ids:[m.id]});
 s.seed=82;
 assert.equal(issue('manual-skill',{skillId:'ranger_detonator',point:click}),null);
 assert.ok(m.hp<80000);
 const before=c.sp;c.cooldown=0;c.skillTimers.ranger_detonator=0;
 assert.match(issue('manual-skill',{skillId:'ranger_detonator',point:click}),/armed traps/);
 assert.equal(c.sp,before);
});
