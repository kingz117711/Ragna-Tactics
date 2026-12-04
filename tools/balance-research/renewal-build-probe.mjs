import assert from 'node:assert/strict';
import {createGame,command,stats,tick,autoAllocationPlan} from '../../src/sim.js';
import {SKILLS,STEP,MAPS,classBuilds} from '../../src/data.js';

// Identical target layout, seeds and character level per class. Archived
// candidate gear quality is deliberately unrefined; no card or potion boost.
const groups={
  archBishop:['ab-exorcist','ab-covenant','ab-duple'],
  royalGuard:['rg-lancer','rg-bastion'],
  warlock:['wl-tetra','wl-frost-pair'],
  sorcerer:['sorc-poison','sorc-fist'],
  guillotineCross:['gc-ripper','gc-wound'],
  shadowChaser:['sc-bow','sc-dagger-menace'],
  sura:['sura-dragon','sura-rush'],
};
const mapId='meadow', dormant=new Set(Object.keys(MAPS).filter(m=>m!==mapId));
const gearFor=id=>id==='rg-lancer'?'eden_spear_i_1434':id==='rg-bastion'?'sword':id.startsWith('gc-')?'eden_katar_i_1289':id==='sc-bow'?'bow':id==='sc-dagger-menace'?'eden_dagger_i_13050':id.startsWith('sura')?'mace':id==='ab-duple'?'mace':id==='sorc-fist'?'eden_dagger_i_13050':'rod';
for(const [job,roles] of Object.entries(groups))for(const id of roles){
  const data=[];
  for(const seed of [23,77,95]){
    const s=createGame(seed),[c,a]=s.characters, build=classBuilds(job).find(b=>b.id===id);
    assert.ok(build,id);
    const learned=Object.fromEntries([...new Set([...(build.skillIds||[]),...(build.setup||[]),...(id==='sorc-fist'?['fire_bolt','cold_bolt','lightning_bolt']:[])])].filter(i=>SKILLS[i]).map(i=>[i,Math.min(i==='wl_tetra_vortex'?8:5,SKILLS[i].maxRank)]));
    Object.assign(c,{job,jobLevel:70,level:115,skills:learned,activeSkills:[],activeSkill:null,gear:{weapon:gearFor(id),...(id==='rg-bastion'?{shield:'unity_buckler_28905'}:{})},autoBuffEnabled:true,tactic:'safe'});
    Object.assign(a,{job:'knight',jobLevel:50,level:115,activeSkills:[],activeSkill:null,skills:{},gear:{weapon:'sword',shield:'guard'},autoBuffEnabled:false});
    for(const u of [c,a])u.attributes=autoAllocationPlan(u);
    const cmd=(type,args,ids=[c.id])=>assert.equal(command(s,{type,ids,...args}),null);
    cmd('build',{buildId:id}); c.attributes=autoAllocationPlan(c);
    cmd('party',{},[c.id,a.id]); cmd('deploy',{mapId},[c.id,a.id]);
    for(const [i,u] of [c,a].entries()){
      Object.assign(u,{x:0,y:i?.65:0,order:'hold',home:{x:0,y:i?.65:0},hp:stats(u).hp,sp:stats(u).sp});
      u.tactics={...u.tactics,autoSkill:i===0,retreatAt:0,potionAt:0,spPotionAt:0};
      u.autoBattle={...u.autoBattle,enabled:false};
    }
    // A stationary partymate lets us quantify support separately from damage.
    a.attackTimer=90; a.hp*=.45;
    const foes=s.maps[mapId].monsters=s.maps[mapId].monsters.slice(0,3);
    for(const [i,m] of foes.entries()){
      Object.assign(m,{kind:'poring',x:2+i*.60,y:(i-1)*.55,hp:250000,home:{x:2+i*.60,y:(i-1)*.55},timer:90,stopped:90});
      delete m.isMiniBoss;delete m.isElite;
    }
    cmd('focus',{targetId:foes[0].id});
    const start=foes.reduce((a,b)=>a+b.hp,0), startSp=c.sp;
    const casts=new Map();
    let minSp=c.sp,dead=false;
    for(let i=0;i<600;i++){
      // Simulate repeated incoming party injury without adding ally damage.
      if(i>0&&i%50===0)a.hp=Math.max(1,a.hp-stats(a).hp*.095);
      const before=new Set(s.effects);
      tick(s,STEP,{idleMaps:dormant});
      minSp=Math.min(minSp,c.sp);
      dead||=c.hp<=0;
      for(const e of s.effects)if(!before.has(e)&&e.kind==='skill'&&typeof e.text==='string')casts.set(e.text,(casts.get(e.text)||0)+1);
    }
    data.push({damage:start-foes.reduce((a,b)=>a+b.hp,0),sp:Math.round(c.sp),minSp:Math.round(minSp),startSp,allyHpPct:Math.round(a.hp/stats(a).hp*100),dead,casts:Object.fromEntries(casts)});
  }
  console.log(JSON.stringify({job,id,data}));
}
