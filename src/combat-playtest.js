// Scratch-only preview scenarios. Never loads or offers a production account.
import { defaultSkills, MAPS } from './data.js';
import { createGame, command, createFieldMvpFixture, stats, autoAllocationPlan } from './sim.js';
import { clearFloorLine, snapToFloor } from './dungeon-navigation.js';

const SCENARIOS = Object.freeze({
  farm: Object.freeze({ mapId:'orc-village', level:61, seed:41 }),
  boss: Object.freeze({ mapId:'prontera-culvert-4f', level:40, seed:11 }),
  'manual-field-melee': Object.freeze({ mapId:'meadow', level:28, seed:41, drill:'melee' }),
  'manual-field-bow': Object.freeze({ mapId:'meadow', level:28, seed:41, drill:'bow' }),
  'manual-field-support': Object.freeze({ mapId:'meadow', level:55, seed:41, drill:'support' }),
  'manual-field-mobility': Object.freeze({ mapId:'meadow', level:55, seed:41, drill:'mobility' }),
  'manual-field-self': Object.freeze({ mapId:'meadow', level:55, seed:41, drill:'self' }),
  'manual-field-ground': Object.freeze({ mapId:'meadow', level:35, seed:41, drill:'ground' }),
  'cue-review': Object.freeze({ mapId:'meadow', level:70, seed:1 }),
  'double-strafe-review': Object.freeze({ mapId:'orc-village', level:70, seed:0 }),
});
export function combatPlaytestSpec(id) {
  return Object.hasOwn(SCENARIOS,id) ? SCENARIOS[id] : null;
}
export function buildCombatPlaytest(id) {
  const spec = combatPlaytestSpec(id);
  if (!spec) throw new Error('Choose a combat playtest.');
  if (spec.drill) return buildManualField(spec);
  if (id==='cue-review'||id==='double-strafe-review') return buildCueReview(spec,id==='double-strafe-review');
  const s=createGame(spec.seed), ids=s.characters.map(c=>c.id);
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

// Selected only by the existing preview/localhost gate in app.js. This save
// has its own test profile; never initialize it on a production account.
function buildCueReview({mapId,level,seed},doubleStrafe=false){
  const s=createGame(seed),[assassin,hunter]=s.characters;
  const item=(uid,itemId)=>({uid,itemId,refine:0,affixes:[],cards:[]});
  const skills={sonic_blow:10};
  Object.assign(assassin,defaultSkills('assassin'),{name:'Aren',job:'assassin',level,jobLevel:45,skills,
    activeSkills:['sonic_blow'],activeSkill:'sonic_blow',manualHotbar:['sonic_blow',...Array(7).fill(null)],autoBuffEnabled:false});
  Object.assign(hunter,defaultSkills('hunter'),{name:'Lyra',job:'hunter',level,jobLevel:45,skills:{double_strafe:10},
    activeSkills:['double_strafe'],activeSkill:'double_strafe',manualHotbar:['double_strafe',...Array(7).fill(null)],autoBuffEnabled:false});
  assassin.gear.weapon=item('cue-review-katar','armory_weapon_katar_50');
  hunter.gear.weapon=item('cue-review-bow','bow');
  s.inventory.gearItems.push(item('cue-review-shield','guard'));
  s.inventory.gear.guard=(s.inventory.gear.guard||0)+1;
  for(const c of [assassin,hunter]){
    c.attributes=autoAllocationPlan(c);
    c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  const field=doubleStrafe?hunter:assassin;
  const error=command(s,{type:'deploy',ids:[field.id],mapId});
  if(error)throw new Error(error);
  const position=doubleStrafe?{x:field.x,y:field.y}:{x:-81,y:-36};
  Object.assign(field,position,{home:position,order:'hold',attackTimer:60,
    autoBattle:{...field.autoBattle,enabled:false},
    tactics:{...field.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0}});
  const target=s.maps[mapId].monsters.find(v=>(doubleStrafe||v.kind==='poring')&&!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp&&!v.areaMob);
  const contact=doubleStrafe
    ?[[2.4,0],[-2.4,0],[0,2.4],[0,-2.4]].map(([x,y])=>({x:position.x+x,y:position.y+y}))
      .find(point=>clearFloorLine(mapId,position,point))??position
    :{x:-80,y:-36};
  Object.assign(target,contact,{home:contact,...doubleStrafe?{}:{hp:10000},timer:90,stopped:90});
  s.maps[mapId].monsters=[target];
  if(doubleStrafe){s.characters=[hunter,assassin];s.seed=seed;}
  return s;
}

function buildManualField({seed,mapId,level,drill}){
  const s=createGame(seed),[actor,peer]=s.characters;
  const [job,skill,weapon]=({melee:['knight','bash','sword'],bow:['hunter','double_strafe','bow'],ground:['wizard','meteor_storm','rod'],support:['sorcerer','so_warmer','rod'],mobility:['shadowChaser','sc_dimensional_door','knife'],self:['wizard','frost_nova','rod']})[drill];
  Object.assign(actor,defaultSkills(job),{job,level,jobLevel:27,skills:{[skill]:5},manualHotbar:[skill,...Array(7).fill(null)],
    activeSkills:[skill],activeSkill:skill,autoBuffEnabled:false});
  actor.gear.weapon={uid:'manual-review-'+weapon,itemId:weapon,refine:0,affixes:[],cards:[]};
  for(const c of [actor,peer]){
    const error=command(s,{type:'deploy',ids:[c.id],mapId});if(error)throw new Error(error);
    c.hp=stats(c).hp;c.sp=stats(c).sp;
    c.tactics={...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0};
    c.autoBuffEnabled=false;
  }
  if(drill==='support')actor.hp=Math.round(stats(actor).hp*.5);
  const p=snapToFloor(mapId,actor),points=[[3.5,0],[5,1],[-4,2],[10,0]].map(([x,y])=>snapToFloor(mapId,{x:p.x+x,y:p.y+y}));
  Object.assign(actor,p,{home:{...p},order:drill==='melee'?'hold':'farm',attackTimer:0,autoBattle:{...actor.autoBattle,enabled:false}});
  const other=snapToFloor(mapId,{x:p.x-8,y:p.y-5});
  Object.assign(peer,other,{home:{...other},order:'hold',attackTimer:95,autoBattle:{...peer.autoBattle,enabled:false}});
  const mobs=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,4);
  mobs.forEach((m,i)=>Object.assign(m,points[i],{home:{...points[i]},timer:90,statuses:{stun:{remaining:25,potency:0,sourceId:actor.id}}}));
  s.maps[mapId].monsters=mobs;
  return s;
}
