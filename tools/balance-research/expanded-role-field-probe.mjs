import assert from 'node:assert/strict';
import {createGame,command,stats,tick,autoAllocationPlan} from '../../src/sim.js';
import {SKILLS,STEP,MAPS,classBuilds} from '../../src/data.js';
// Seeded 85-second live hunt, no potions, on the actual Churchyard map.
// Compare selectable rotations with the same starter frontline partner.
// Kills are party credit; these numbers do not establish solo or MVP balance.
const groups={starGladiator:['sg-solar','sg-mark'],starEmperor:['se-burst','se-stellar'],soulLinker:['sl-link','sl-strike'],soulReaper:['sr-curse','sr-drain']};
const mapId='glast-churchyard', dormant=new Set(Object.keys(MAPS).filter(m=>m!==mapId));
for(const [job,roles] of Object.entries(groups))for(const id of roles){
 for(const seed of [23,77,95]){
  const s=createGame(seed),[c,a]=s.characters, build=classBuilds(job).find(b=>b.id===id);
  const learned=Object.fromEntries(build.skillIds.map(i=>[i,Math.min(7,SKILLS[i].maxRank)]));
  Object.assign(c,{job,jobLevel:50,level:100,skills:learned,activeSkills:[],activeSkill:null,gear:job.startsWith('soul')?{weapon:'rod'}:{},autoBuffEnabled:true});
  Object.assign(a,{job:'runeKnight',jobLevel:50,level:100,activeSkills:['bash'],activeSkill:'bash',skills:{bash:5,provoke:5},gear:{weapon:'sword',shield:'guard'},autoBuffEnabled:false});
  for(const u of [c,a])u.attributes=autoAllocationPlan(u);
  const cmd=(type,args,ids=[c.id])=>assert.equal(command(s,{type,ids,...args}),null);
  cmd('build',{buildId:id});c.attributes=autoAllocationPlan(c);
  cmd('party',{},[c.id,a.id]);cmd('deploy',{mapId},[c.id,a.id]);
  const deployed=s.maps[mapId], enemies=deployed.monsters.filter(m=>m.hp>0&&!m.isElite&&!m.isMiniBoss&&!m.fieldMvp);
  const startNear=enemies.sort((l,r)=>Math.hypot(l.x-c.x,l.y-c.y)-Math.hypot(r.x-c.x,r.y-c.y))[0];
  for(const u of [c,a]){
    Object.assign(u,{hp:stats(u).hp,sp:u===a?Math.round(stats(u).sp*.55):stats(u).sp});
    u.tactics={...u.tactics,autoSkill:true,retreatAt:0,potionAt:0,spPotionAt:0};
  }
  const point={x:startNear.x,y:startNear.y};
  Object.assign(c,{x:point.x-.4,y:point.y});Object.assign(a,{x:point.x-.4,y:point.y});
  cmd('rally',{mapId,point},[c.id,a.id]);
  const timers={},start=s.time,oldKills=c.kills||0;
  let minHp=c.hp, down=false,star=0,spFx=0,old=new Set();
  for(let k=0;k<850;k++){
    const before={...c.skillTimers};
    tick(s,STEP,{idleMaps:dormant});
    minHp=Math.min(c.hp,minHp);down||=c.hp<=0;
    for(const [key,n] of Object.entries(c.skillTimers||{}))if(n>(before[key]||0)+1e-6)timers[key]=(timers[key]||0)+1;
    const effects=new Set(s.effects);
    for(const e of effects)if(!old.has(e)){ if(e.text==='Falling Stars' && e.x!==c.x) star++; if(e.kind==='heal' && String(e.text).endsWith(' SP')) spFx++; }
    old=effects;
  }
  console.log(JSON.stringify({job,id,seed,time:Math.round(s.time-start),down,minHp:Math.round(minHp),kills:(c.kills||0)-oldKills,casts:timers,star,spFx,routed:c.activeSkills,autoBuff:c.autoBuffSkills}));
 }
}
