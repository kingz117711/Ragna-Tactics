import { createGame, command, advance, stats, autoAllocationPlan } from '../../src/sim.js';
import {baseNeed, MAPS, MONSTERS} from '../../src/data.js';
const cases = [[1,'novice','meadow'],[10,'swordsman','forest'],[25,'swordsman','payon'],[50,'knight','pyramid-dungeon'],[75,'knight','clock-tower'],[100,'runeKnight','juno-field'],[125,'runeKnight','abyss-sanctum'],[145,'runeKnight','biolabs-crucible']];
const cumulative = c => Array.from({length:c.level-1},(_,i)=>baseNeed(i+1)).reduce((a,b)=>a+b,0)+c.exp;
for(const [level,job,map] of cases){
 const results=[];
 for(const seed of [11,22,33]){
  const s=createGame(seed),c=s.characters[0]; c.level=level;c.job=job;c.attributes=autoAllocationPlan(c); c.hp=stats(c).hp; c.sp=stats(c).sp; c.tactics.autoSkill=false;c.tactics.potionAt=0;c.potions=0;
  const xp0=cumulative(c); const msg=command(s,{type:'deploy',ids:[c.id],mapId:map}); if(msg)throw Error(msg);
  advance(s,300,{effects:false});
  results.push({kills:c.kills,xp:Math.round(cumulative(c)-xp0),level:c.level,hp:Math.round(c.hp),status:c.status});
 }
 console.log(JSON.stringify({level,job,map,results}));
}
