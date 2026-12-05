// A stationary one-target fixture for sustained combat, not an XP/farm run.
import assert from 'node:assert/strict';
import {createGame,command,stats,tick,autoAllocationPlan} from '../../src/sim.js';
import {MAPS,STEP,classBuilds,SKILLS,isBuffSkill} from '../../src/data.js';
import {buildsFor} from '../../src/skills-ui.js';
import {playerBuildGuide} from '../../src/build-guides.js';

const rows=[
 ['guillotineCross','gc-ripper','eden_katar_i_1289'],
 ['guillotineCross','gc-wound','eden_dagger_iii_13066'],
 ['guillotineCross','gc-sustain','eden_dagger_iii_13066'],
 ['sura','sura-asura','eden_mace_i_16004'],
 ['sura','sura-rush','eden_mace_i_16004'],
 ['warlock','wl-comet','eden_staff_iii_1658'],
 ['archBishop','ab-exorcist','eden_staff_iii_1658'],
 ['archBishop','ab-duple','eden_mace_i_16004'],
];
const secs=60,mapId='meadow',idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
for(const [job,buildId,weapon] of rows){
 const build=buildsFor(job).find(b=>b.id===buildId);
 if(!build)continue;
 const output=[];
 for(const seed of [23,77,95]){
  const s=createGame(seed),c=s.characters[0],guide=playerBuildGuide(job,build);
  Object.assign(c,{job,level:120,jobLevel:70,skills:{},gear:{weapon}});
  for(const {id,rank} of guide.training)for(let i=0;i<rank;i++)assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),null);
  for(const id of build.skills)for(let i=c.skills[id]||0;i<Math.min(5,SKILLS[id].maxRank);i++){
   if(command(s,{type:'skill-learn',ids:[c.id],skillId:id}))break;
  }
  if(classBuilds(job).some(b=>b.id===buildId))assert.equal(command(s,{type:'build',ids:[c.id],buildId}),null);
  assert.equal(command(s,{type:'skill-preset',ids:[c.id],skills:build.skills.filter(id=>!isBuffSkill(id))}),null);
  assert.equal(command(s,{type:'skill-buff-preset',ids:[c.id],buffs:build.skills.filter(isBuffSkill)}),null);
  c.attributes=autoAllocationPlan(c);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  Object.assign(c,{x:0,y:0,home:{x:0,y:0},hp:stats(c).hp,sp:stats(c).sp,tactics:{...c.tactics,autoSkill:true},autoBuffEnabled:true});
  const m=s.maps[mapId].monsters[0];s.maps[mapId].monsters=[m];
  Object.assign(m,{kind:'poring',x:1.5,y:0,hp:2500000,timer:120,stopped:120,home:{x:1.5,y:0}});
  delete m.isElite;delete m.isMiniBoss;
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
  const castNames={},start=m.hp;
  for(let i=0;i<secs/STEP;i++){
   const prior=new Set(s.effects);
   tick(s,STEP,{idleMaps});
   for(const e of s.effects)if(!prior.has(e)&&e.castName?.casterId===c.id){const name=e.castName.label;castNames[name]=(castNames[name]||0)+1;}
  }
  output.push({seed,dps:Math.round((start-m.hp)/secs),sp:Math.round(c.sp),castNames});
 }
 console.log(JSON.stringify({job,buildId,output}));
}
