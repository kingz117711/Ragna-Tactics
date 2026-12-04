import {command,createGame,advance,stats} from '../../src/sim.js';
import {unlimitFactor,wargPresent} from '../../src/ranger-skills.js';
const profiles={
  bow:{skills:{aimed_bolt:5,unlimit:5,arrow_storm:5,ankle_snare:5},rotation:['aimed_bolt','arrow_storm'],buff:['unlimit'],preset:'ranger-storm'},
  warg:{skills:{warg_mastery:1,warg_teeth:5,warg_bite:5,warg_strike:5},rotation:['warg_bite','warg_strike'],buff:['warg_mastery'],preset:'ranger-warg'},
  traps:{skills:{trap_research:5,claymore_trap:5,cluster_bomb:5,ankle_snare:5},rotation:['cluster_bomb','ankle_snare','claymore_trap'],buff:[],preset:'ranger-traps'},
};
for(const [label,p] of Object.entries(profiles)){
  const results=[];
  for(const seed of [82,314,713]){
    const s=createGame(seed),[c,guard]=s.characters;
    Object.assign(c,{job:'ranger',level:72,jobLevel:55,skills:p.skills,activeSkills:p.rotation,activeSkill:p.rotation[0],autoBuffs:p.buff,
      buildId:p.preset,attributes:{dex:65,agi:21,int:20,vit:26,luk:10},gear:{weapon:{itemId:'eden_bow_i_1747',refine:0,affixes:[],cards:[]}}});
    Object.assign(guard,{job:'knight',level:72,jobLevel:55,skills:{bash:5,endure:5},activeSkills:['bash'],activeSkill:'bash',autoBuffs:['endure'],
      attributes:{str:40,agi:15,vit:65,dex:30}});
    for(const a of [c,guard]){a.hp=stats(a).hp;a.sp=stats(a).sp;}
    command(s,{type:'party',ids:[c.id,guard.id],name:'Trial'});
    command(s,{type:'deploy',ids:[c.id,guard.id],mapId:'orc-dungeon'});
    const spells=new Set();let uptime=0;
    for(let sec=0;sec<70;sec++){
      advance(s,1);
      if(unlimitFactor(c))uptime++;
      for(const e of s.effects)if(e.kind==='skill')spells.add(e.text);
    }
    results.push({kills:c.kills,hp:Math.round(c.hp),sp:Math.round(c.sp),uptime,warg:wargPresent(c),nested:[...spells].filter(x=>/Aimed|No Limits|Cluster|Warg|Ankle/.test(x))});
  }
  console.log(label,JSON.stringify(results));
}
