// Diagnostic, isolated combat-lab benchmark; never reads or writes a save.
// Example: SEEDS=30 FLOORS=1,5,10 node tools/balance-research/tower-pilot.mjs
import {character,command,createGame,stats,autoAllocationPlan,canEquipGear} from '../../src/sim.js';
import {defaultSkills,STEP} from '../../src/data.js';
import {planFloor} from '../../src/challenger-tower/plan.js';
import {proposedMvpHpMultiplier} from '../../src/challenger-tower/tuning.js';
import {startTowerReviewFight,readyTowerFight,stepTowerFight} from '../../src/challenger-tower/fight.js';

const seeds=Number(process.env.SEEDS||30), cap=Number(process.env.SECONDS||240), levelOption=process.env.LEVEL||'30', week=Number(process.env.WEEK||0);
const level=levelOption==='auto' ? null : Number(levelOption);
const hpOption=process.env.BOSS_HP_MULTIPLIER||'1', bossAttackMultiplier=Number(process.env.BOSS_ATTACK_MULTIPLIER||1);
const floors=(process.env.FLOORS||'1,5,10').split(',').map(Number);
if(!Number.isSafeInteger(seeds)||seeds<1||seeds>1000||!Number.isFinite(cap)||cap<1||(level!==null&&(!Number.isSafeInteger(level)||level<1||level>150))||!Number.isSafeInteger(week)||
   floors.some(f=>!Number.isSafeInteger(f)||f<1||f>100))throw Error('Invalid benchmark options');
const profile=process.env.PROFILE||'basic',floorTemplate=process.env.FLOOR_TEMPLATE==='1',isolateMvp=process.env.ISOLATE_MVP==='1',seedOffset=Number(process.env.SEED_OFFSET||0);
if(!Number.isSafeInteger(seedOffset)||seedOffset<0)throw Error('Invalid seed offset');
if(!['basic','built'].includes(profile))throw Error('Invalid profile');
function fixture(seed,fixtureLevel){
  const guild=createGame(seed,{soloMapId:'meadow'});
  const jobs=profile==='built' && fixtureLevel>=99 ? ['runeKnight','archBishop','ranger','warlock','royalGuard'] : ['knight','priest','hunter','wizard','blacksmith'];
  guild.characters=jobs.map((job,i)=>{
    const c=character('c'+(i+1),job,i%2?'f':'m');
    c.job=job;c.level=fixtureLevel;c.jobLevel=20;
    const kit=defaultSkills(job);c.skills=kit.skills;c.activeSkills=kit.activeSkills||[];
    if(profile==='built'){
      c.jobLevel=50;c.attributes=autoAllocationPlan(c);Object.assign(c,defaultSkills(job));
      if(['priest','archBishop'].includes(job)){c.skills={heal:5,blessing:5,holy_light:1};c.activeSkill='heal';c.activeSkills=['heal','holy_light'];}
      c.tactics.autoSkill=true;c.tactics.potionAt=.45;c.tactics.retreatAt=0;
      const weapon=['hunter','ranger'].includes(job)?(fixtureLevel>=80?'glorious_hunter_bow_1743':'bow'):
        ['wizard','warlock','priest','archBishop'].includes(job)?(fixtureLevel>=100&&job==='warlock'?'illusion_wizardry_staff_2039':'rod'):'flamberge_1129';
      c.gear={};for(const [slot,itemId] of Object.entries({weapon,armor:'cotton_shirt',shield:'guard',garment:'hood',footwear:'sandal'}))
        if(canEquipGear(job,itemId,fixtureLevel))c.gear[slot]={itemId,refine:4,cards:[],affixes:[]};
    }
    c.hp=stats(c).hp;c.sp=stats(c).sp;return c;
  });
  if(profile==='built'){const error=command(guild,{type:'party',ids:guild.characters.map(c=>c.id)});if(error)throw Error(error);}
  return guild;
}
const observations=[];
for(const floor of floors)for(let seed=seedOffset+1;seed<=seedOffset+seeds;seed++){
  const fixtureLevel=level??planFloor(floor,'regular',week).level;
  const bossHpMultiplier=hpOption==='template'?proposedMvpHpMultiplier(floor):Number(hpOption);
  const guild=fixture(seed,fixtureLevel),fight=startTowerReviewFight(guild,{floor,party:guild.characters.map(c=>c.id),seed,bossHpMultiplier,bossAttackMultiplier,week,floorTemplate});
  readyTowerFight(fight);
  while(fight.steps*STEP<cap&&!['cleared','wipe'].includes(fight.run.phase)){
    if(isolateMvp&&fight.run.encounter.rank==='mvp')for(const mob of fight.s.maps[fight.mapId].monsters)
      if(mob.towerId!==`${floor}:0:0`){mob.hp=0;mob.rewarded=true;}
    stepTowerFight(fight,1);
  }
  observations.push({floor,seed,result:fight.run.phase,time:Math.round(fight.steps*STEP*10)/10,
    dead:fight.s.characters.filter(c=>c.hp<=0).length,
    redPotionsUsed:50-fight.s.characters.reduce((n,c)=>n+c.potions,0)});
}
const summary=floors.map(floor=>{
  const runs=observations.filter(row=>row.floor===floor),wins=runs.filter(row=>row.result==='cleared');
  const times=wins.map(row=>row.time).sort((a,b)=>a-b);
  return {floor,runs:runs.length,clears:wins.length,wipes:runs.filter(row=>row.result==='wipe').length,
    timeouts:runs.length-wins.length-runs.filter(row=>row.result==='wipe').length,
    medianClearSeconds:times.length?times[Math.floor(times.length/2)]:null,
    minimumClearSeconds:times[0]??null,maximumClearSeconds:times.at(-1)??null,
    totalDeaths:runs.reduce((sum,row)=>sum+row.dead,0),
    meanRedPotionsUsed:runs.reduce((sum,row)=>sum+row.redPotionsUsed,0)/runs.length};
});
console.log(JSON.stringify({fixture:`5 synthetic ${level===null?'floor-recommended':`Lv${level}`} ${profile} characters; no manual orders; 10 red potions each`,
  week,seedOffset,bossHpMultiplier:hpOption,bossAttackMultiplier,floorTemplate,isolateMvp,secondsCap:cap,results:summary,observations},null,2));
