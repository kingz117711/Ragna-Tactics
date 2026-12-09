// Run the same fixture on two revisions and compare the state/report digest.
// This is a disposable replay, not a production save or a balance baseline.
import {createHash} from 'node:crypto';
import {command,createGame,settleOffline,stats} from '../src/sim.js';
import {MAPS,OFFLINE_CAP} from '../src/data.js';

const fixture=process.argv[2]??'one';
const seconds=Number(process.argv[3]??OFFLINE_CAP);
if(!['one','five'].includes(fixture)||!Number.isFinite(seconds)||seconds<1||seconds>OFFLINE_CAP)
  throw Error('Usage: node scripts/benchmark-offline-return.mjs [one|five] [seconds, 1–14400]');
const s=createGame(9042);
if(fixture==='one'){
  const error=command(s,{type:'deploy',ids:[s.characters[0].id],mapId:'meadow'});
  if(error)throw Error(error);
}else{
  for(const [i,mapId] of ['meadow','payon','pyramid-1f','orc-outpost','biolabs-2f'].entries()){
    const c=s.characters[i]??structuredClone(s.characters[0]);
    if(!s.characters[i]){c.id='c'+(i+1);c.name='Bench '+(i+1);s.characters.push(c);}
    Object.assign(c,{job:i<3?'assassin':'guillotineCross',buildId:null,level:70+i*20,jobLevel:40,
      skills:{},activeSkills:[],activeSkill:null,tactics:{autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0}});
    Object.assign(c,MAPS[mapId].deploy??{x:-5,y:8});
    Object.assign(c,{mapId,home:{x:c.x,y:c.y},order:'farm',status:'farming',hp:stats(c).hp,sp:stats(c).sp});
  }
}
const start=performance.now(),report=settleOffline(s,seconds);
console.log(JSON.stringify({fixture,seconds,wallMs:Math.round(performance.now()-start),
  kills:report.kills,zeny:report.zeny,digest:createHash('sha256').update(JSON.stringify({s,report})).digest('hex')}));
