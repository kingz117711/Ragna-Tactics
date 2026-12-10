// Measure legally trained current-stage presets, not authored skill counts.
import assert from 'node:assert/strict';
import {createGame,command,canEquipGear,stats,tick,autoAllocationPlan} from '../../src/sim.js';
import {JOBS,MAPS,STEP,SKILLS,classBuilds,promotionRequirement,skillPointsFor,skillCatalog} from '../../src/data.js';
import {autoSkillPlan} from '../../src/skill-training.js';
import {ARMORY_TIER_LEVELS,armoryFamilyFor} from '../../src/armory.js';
const jobs=(process.env.JOBS??'gypsy,clown,assassinCross').split(',');
const hpStart=Number(process.env.START_HP??1);
const allyHpStart=Number(process.env.ALLY_HP??1);
assert.ok(allyHpStart>0&&allyHpStart<=1,"ALLY_HP must be a fraction of max HP");
assert.ok(hpStart>0&&hpStart<=1,'START_HP must be a fraction of max HP');
const seeds=(process.env.SEEDS??'23,77').split(',').map(Number);
const mapId=process.env.FIELD_MAP||'clock-belfry';
assert.ok(MAPS[mapId]&&!MAPS[mapId].boss,'Choose an existing ordinary field');
const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
const stageOwns=(job,id)=>SKILLS[id]?.job===job||SKILLS[id]?.sharedJobs?.includes(job);
const train=(s,unit,build)=>{
 const plan=autoSkillPlan(unit);
 if(plan.steps.length)assert.equal(command(s,{type:'skill-auto-apply',ids:[unit.id],expected:plan.key}),null,unit.job+' train');
 assert.equal(skillPointsFor(unit),0,unit.job+' '+build);
};
for(const job of jobs)for(const build of classBuilds(job).filter(x=>!process.env.BUILD||x.id===process.env.BUILD))for(const seed of seeds){
 const s=createGame(seed),[c,ally]=s.characters,ids=[c.id],path=[];
 for(let j=job;j;j=JOBS[j].parent)path.unshift(j);
 if(path[0]!=='novice')path.unshift('novice');
 c.level=99;
 for(const stage of path){
  if(c.job!==stage)assert.equal(command(s,{type:'promote',ids,job:stage}),null);
  c.jobLevel=stage===job?JOBS[job].jobLevelCap:promotionRequirement(stage).jobLevel;
  if(classBuilds(stage).some(b=>b.id===build.id))assert.equal(command(s,{type:'build',ids,buildId:build.id}),null);
  train(s,c,build.id);
 }
 // c.level is still the Lv. 99 promoted-so-far value here, so the fixture uses
 // the rung that level can actually wear; the rotation itself is the subject.
 const family=armoryFamilyFor(build);
 const tier=ARMORY_TIER_LEVELS.filter(t=>t<=c.level).at(-1)??ARMORY_TIER_LEVELS[0];
 const weapon='armory_weapon_'+family+'_'+tier;
 assert.ok(canEquipGear(job,weapon,c.level),job+' '+build.id+' '+weapon);
 c.gear={weapon:{itemId:weapon,refine:0,cards:[],affixes:[],uid:'fixture_weapon'}};
 if(/shield/i.test(build.gear??'')&&!/optional/i.test(build.gear??'')){
  const itemId='armory_field_'+tier+'_shield';
  assert.ok(canEquipGear(job,itemId,c.level),job+' '+build.id+' '+itemId);
  c.gear.shield={itemId,refine:0,cards:[],affixes:[],uid:'fixture_shield'};
 }
 c.attributes=autoAllocationPlan(c);
 assert.equal(command(s,{type:'build',ids,buildId:build.id}),null);
 const intended=[...new Set([...c.activeSkills,...(c.autoBuffs??[])])];
 const own=skillCatalog(job).map(([id])=>id).filter(id=>stageOwns(job,id));
 const withAlly=process.env.SUPPORT_PAIR==='1'||/song|wanderer|minstrel/.test(build.id);
 if(withAlly){
  Object.assign(ally,{level:99,job:'knight',jobLevel:50,skills:{bash:5,endure:5},activeSkills:['bash'],activeSkill:'bash',gear:{weapon:{itemId:'progression_spear_90',refine:0,cards:[],affixes:[],uid:'fixture_ally'}}});
  ally.attributes=autoAllocationPlan(ally);
 }
 const crew=withAlly?[c,ally]:[c],party=crew.map(x=>x.id),casts={};
 for(const u of crew){const st=stats(u);u.hp=u===c?st.hp*hpStart:st.hp*allyHpStart;u.sp=u===ally&&process.env.SUPPORT_PAIR==='1'?st.sp*.35:st.sp;u.tactics={...u.tactics,autoSkill:true,potionAt:0,spPotionAt:0,retreatAt:0};}
 if(withAlly)assert.equal(command(s,{type:'party',ids:party}),null);
 assert.equal(command(s,{type:'deploy',ids:party,mapId}),null);
 let down=false,old=new Set();
 const seconds=Number(process.env.SECONDS??90);
 for(let t=0;t<Math.round(seconds/STEP)&&c.hp>0;t++){
  tick(s,STEP,{idleMaps});
  down||=crew.some(u=>u.hp<=0);
  for(const e of s.effects)if(!old.has(e)&&e.castName?.casterId===c.id&&!e.suppressText){
   const name=e.castName.label;casts[name]=(casts[name]??0)+1;
  }
  old=new Set(s.effects);
 }
 console.log(JSON.stringify({job,build:build.id,seed,mapId,seconds,weapon,party:party.length,
  legalPointsLeft:skillPointsFor(c),rotation:intended.map(id=>SKILLS[id]?.name??id),
  currentStage:intended.filter(id=>own.includes(id)).map(id=>SKILLS[id].name),
  casts,ally:withAlly?{skills:ally.activeSkills,hp:Math.round(ally.hp),sp:Math.round(ally.sp),damage:Math.round(stats(ally).atk)}:null,kills:s.milestones.enemiesDefeated||0,down}));
}
