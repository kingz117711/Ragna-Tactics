// Scratch-only preview scenarios. Never loads or offers a production account.
import { defaultSkills, MAPS } from './data.js';
import { createGame, command, createFieldMvpFixture, stats, autoAllocationPlan } from './sim.js';
import { clearFloorLine, snapToFloor } from './dungeon-navigation.js';

const SCENARIOS = Object.freeze({
  farm: Object.freeze({ mapId:'orc-village', level:61, seed:41 }),
  boss: Object.freeze({ mapId:'prontera-culvert-4f', level:40, seed:11 }),
});
export function combatPlaytestSpec(id) {
  return Object.hasOwn(SCENARIOS,id) ? SCENARIOS[id] : null;
}
export function buildCombatPlaytest(id) {
  const spec = combatPlaytestSpec(id);
  if (!spec) throw new Error('Choose one of the two combat playtests.');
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
