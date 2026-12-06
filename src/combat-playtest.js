import {addDensePreviewHunt} from './regular-density-playtest.js';
// Scratch-only preview scenarios. Never loads or offers a production account.
import { defaultSkills, MAPS, FIRST_JOB_KIT } from './data.js';
import { createGame, command, createFieldMvpFixture, stats, autoAllocationPlan } from './sim.js';
import { clearFloorLine, snapToFloor } from './dungeon-navigation.js';

const DENSITY_ROUTES=Object.freeze({
  meadow:{mapId:'meadow',level:4,job:'novice',jobLevel:5,seed:41,skillRanks:{first_aid:1},kit:'knife'},
  culvert:{mapId:'prontera-culvert-2f',level:15,job:'archer',jobLevel:13,seed:41,skillRanks:{arrow_shower:3,double_strafe:5}},
  sphinx:{mapId:'sphinx-hall',level:50,job:'knight',jobLevel:35,seed:41,skillRanks:{bowling_bash:3,magnum_break:2,bash:5,sword_mastery:1},kit:'sword'},
});
const SCENARIOS = Object.freeze({
  farm: Object.freeze({ mapId:'orc-village', level:61, seed:41 }),
  speed: Object.freeze({ mapId:'prontera-culvert-4f', level:150, seed:21 }),
  boss: Object.freeze({ mapId:'prontera-culvert-4f', level:40, seed:11 }),
});
export function combatPlaytestSpec(id) {
  const match=/^(standard|dense)-(meadow|culvert|sphinx)$/.exec(id);
  if(match)return {...DENSITY_ROUTES[match[2]],doubleDensity:match[1]==='dense'};
  return Object.hasOwn(SCENARIOS,id) ? SCENARIOS[id] : null;
}
export function buildCombatPlaytest(id, seed) {
  const spec = combatPlaytestSpec(id);
  if (!spec) throw new Error('Choose a combat playtest.');
  const s=createGame(seed??spec.seed), ids=s.characters.map(c=>c.id);
  if(spec.job) {
    const [c]=s.characters,skills={...spec.skillRanks},activeSkills=Object.keys(skills).filter(k=>k!=='sword_mastery');
    Object.assign(c,defaultSkills(spec.job),{job:spec.job,level:spec.level,jobLevel:spec.jobLevel,skills,activeSkills,activeSkill:activeSkills[0]});
    c.attributes=autoAllocationPlan(c);
    c.gear={weapon:{uid:'bench_'+c.id,itemId:spec.kit??FIRST_JOB_KIT[spec.job],refine:0,affixes:[],cards:[]},
      armor:{uid:'bench_armor_'+c.id,itemId:'cotton_shirt',refine:0,affixes:[],cards:[]}};
    const st=stats(c);c.hp=st.hp;c.sp=st.sp;
    if(spec.doubleDensity)addDensePreviewHunt(s,spec.mapId);
    const error=command(s,{type:'deploy',ids:[c.id],mapId:spec.mapId});
    if(error)throw new Error(error);
    return s;
  }
  if (id==='speed') {
    const c=s.characters[0];
    Object.assign(c,defaultSkills('thief'),{job:'thief',level:spec.level,jobLevel:50,attributes:{...c.attributes,agi:119},
      skills:{},activeSkills:[],activeSkill:null,autoBuffEnabled:false});
    c.tactics.autoSkill=false;
    c.hp=stats(c).hp; c.sp=stats(c).sp;
    const error=command(s,{type:'deploy',ids:[c.id],mapId:spec.mapId});
    if(error)throw new Error(error);
    const field=s.maps[spec.mapId];
    const anchor=snapToFloor(spec.mapId,MAPS[spec.mapId].zones[0]||c);
    const target=createFieldMvpFixture(s,'goldenThiefBug',{at:anchor});
    // Use the existing boss's health for a long, low-clutter preview. This
    // sample is local to the preview and never loads a cloud player.
    field.monsters=[target];
    Object.assign(target,{timer:100,targetId:null});
    const spot=snapToFloor(spec.mapId,{x:target.x+.8,y:target.y});
    Object.assign(c,spot,{home:{...spot}});
    const focus=command(s,{type:'focus',ids:[c.id],targetId:target.id});
    if(focus)throw new Error(focus);
    return s;
  }
  for (const [i,c] of s.characters.entries()) {
    const job=i ? 'priest' : 'knight';
    const skills=i ? {heal:5,holy_light:5} : {bash:5,pierce:5};
    const activeSkills=Object.keys(skills);
    Object.assign(c,defaultSkills(job),{level:spec.level,job,jobLevel:24,skills,activeSkills,activeSkill:activeSkills[0]});
    c.attributes=autoAllocationPlan(c);
    const st=stats(c); c.hp=st.hp; c.sp=st.sp;
  }
  for (const order of [{type:'party',ids},{type:'deploy',ids,mapId:spec.mapId}]) {
    const error=command(s,order);
    if(error)throw new Error(error);
  }
  if (id==='boss') {
    const map=MAPS[spec.mapId], lead=s.characters[0], anchor=map.zones[0]||lead;
    const base=snapToFloor(spec.mapId,anchor);
    for (const [i,c] of s.characters.entries()) {
      const point=snapToFloor(spec.mapId,{x:base.x+i*1.4,y:base.y});
      Object.assign(c,point,{home:{...point},order:'hold'});
      c.autoBattle.enabled=false;
    }
    const offsets=[[5,0],[-5,0],[0,5],[0,-5]];
    const position=offsets.map(([x,y])=>snapToFloor(spec.mapId,{x:base.x+x,y:base.y+y}))
      .find(pt=>Math.hypot(pt.x-base.x,pt.y-base.y)>=3 && clearFloorLine(spec.mapId,base,pt));
    createFieldMvpFixture(s,'goldenThiefBug',{at:position||base});
  }
  return s;
}
