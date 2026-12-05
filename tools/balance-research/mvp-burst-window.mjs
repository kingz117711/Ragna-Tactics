// Controlled opening burst on a live selected Field MVP. This measures one
// committed skill, not DPS or an entire fight. Run unchanged before/after.
import assert from 'node:assert/strict';
import {createGame,createFieldMvpFixture,command,manualSkillAim,stats,tick} from '../../src/sim.js';
import {MAPS,STEP} from '../../src/data.js';
const seeds=[23,77,95];
const mapId='orc-village',idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
const cases=[
 ['guillotineCross','cross_impact','eden_dagger_iii_13066',1],
 ['sura','asura_strike','mace',1],['sura','asura_strike','mace',.25],
 ['runeKnight','ignition_break','eden_slayer_iii_1197',1],
 ['warlock','comet','eden_staff_iii_1658',1],
];
for(const [job,skillId,weapon,spFraction] of cases){
 const hits=[];
 for(const seed of seeds){
  const s=createGame(seed),c=s.characters[0];
  Object.assign(c,{job,level:120,jobLevel:70,skills:{[skillId]:5},activeSkills:[skillId],activeSkill:skillId,gear:{weapon},attributes:{str:65,int:55,dex:55,agi:45},autoBuffEnabled:false});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  const m=createFieldMvpFixture(s,'orcLord',{at:{x:c.x+.4,y:c.y}});s.maps[mapId].monsters=[m];
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp*spFraction,tactics:{...c.tactics,autoSkill:false}});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
  const hp=m.hp,sp=c.sp;
  assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId}),null);
  assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId,...(manualSkillAim(c,skillId)==='self'?{}:manualSkillAim(c,skillId)==='ground'?{point:{x:m.x,y:m.y}}:{targetId:m.id})}),null);
  for(let i=0;i<30&&c.cast?.kind==='manual-skill';i++)tick(s,STEP,{idleMaps});
  hits.push({damage:hp-m.hp,spent:Math.round(sp-c.sp)});
 }
 console.log(JSON.stringify({job,skillId,spFraction,hits}));
}
