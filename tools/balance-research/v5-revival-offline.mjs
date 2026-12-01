// Synthetic 4h offline test of learned Acolyte-line resurrection, not a progression forecast.
import {createGame, command, stats, autoAllocationPlan, settleOffline} from '../../src/sim.js';
import {defaultSkills} from '../../src/data.js';
const seed=Number(process.env.SEED||11), seconds=Number(process.env.SECONDS||14400);
const s=createGame(seed), [healer,farmer]=s.characters;
for(const [c,job] of [[healer,'archBishop'],[farmer,'ranger']]) {
  c.job=job; c.level=100; c.jobLevel=50; c.attributes=autoAllocationPlan(c);
  Object.assign(c,defaultSkills(job)); c.tactics.autoSkill=true; c.tactics.retreatAt=0; c.potions=10;
  const itemId=job==='ranger'?'glorious_hunter_bow_1743':'rod';
  c.gear={weapon:{itemId,refine:4,cards:[],affixes:[]}};
  c.hp=stats(c).hp; c.sp=stats(c).sp;
}
healer.skills={heal:5,resurrection:1,holy_light:1}; healer.activeSkill='heal'; healer.activeSkills=['heal','holy_light'];
let err=command(s,{type:'party',ids:['c1','c2']}); if(err)throw Error(err);
err=command(s,{type:'deploy',ids:['c1'],mapId:'forest'}); if(err)throw Error(err);
farmer.x=healer.x; farmer.y=healer.y; farmer.hp=0; farmer.status='down';
const report=settleOffline(s,seconds);
console.log(JSON.stringify({seed,seconds:report.seconds,scenario:'Lv100 synthetic Archbishop + Ranger, +4 weapon, forest, Ranger starts down, no manual commands',kills:report.kills,zeny:report.zeny,characters:s.characters.map(c=>({job:c.job,hp:Math.round(c.hp),sp:Math.round(c.sp),status:c.status,mapId:c.mapId,kills:c.kills,resurrectionReadyAt:c.resurrectionReadyAt??null})),bossKills:s.milestones.bossKills}));
