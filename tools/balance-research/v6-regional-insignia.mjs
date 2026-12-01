// Diagnostic only: fixed level/gear, 10-minute horizon, no acquisition or town time.
// The extrapolation is NOT a completion-time guarantee. Reproduce with node.
import {createGame, character, command, advance, stats, autoAllocationPlan} from '../../src/sim.js';
import {FORGE, MONSTERS, defaultSkills} from '../../src/data.js';
const scenarios = {
  coastal_emblem: [['byalan-dungeon','marse'],['byalan-dungeon','marse'],['byalan-dungeon','obeaune'],['byalan-dungeon','obeaune'],['byalan-grotto','crab']],
  glacial_emblem: [['audhumbla-tundra','snowier'],['audhumbla-tundra','snowier'],['audhumbla-tundra','siroma'],['audhumbla-tundra','siroma'],['ice-sanctum','iceTitan']],
  scaraba_emblem: [['ant-hell-hive','hornScaraba'],['ant-hell-hive','hornScaraba'],['ant-hell-hive','antlerScaraba'],['ant-hell-hive','antlerScaraba'],['lair-dunes','miGao']],
};
const duration=Number(process.env.SECONDS||600);
const seeds=(process.env.SEEDS||'11,22').split(',').map(Number);
for(const [recipe,plan] of Object.entries(scenarios)) for(const seed of seeds) {
  const s=createGame(seed); while(s.characters.length<5)s.characters.push(character(`c${s.characters.length+1}`,'Test'));
  for(let i=0;i<5;i++) {
    const c=s.characters[i], [mapId,target]=plan[i];
    c.level=150;c.job='ranger';c.attributes=autoAllocationPlan(c); Object.assign(c,defaultSkills('ranger'));
    c.gear={weapon:{itemId:'glorious_hunter_bow_1743',refine:4,cards:[],affixes:[]}};
    c.hp=stats(c).hp;c.sp=stats(c).sp;
    for(const cmd of [{type:'deploy',ids:[c.id],mapId},{type:'auto-battle',ids:[c.id],enabled:true,target,radius:32,wholeMap:true}]) {
      const error=command(s,cmd); if(error) throw Error(error);
    }
  }
  advance(s,duration,{effects:false});
  const ingredients=Object.fromEntries(Object.entries(FORGE[recipe].materials).map(([name,required])=>{
    const earned=s.inventory.materials[name]||0;
    return [name,{required,earned,extrapolatedHours:earned?required/earned*duration/3600:null}];
  }));
  console.log(JSON.stringify({recipe,seed,seconds:duration,assumptions:'five solo Lv150 Rangers, +4 bows, targeted farming, no stockpile, no gathering assignment; short snapshot',ingredients,
    characters:s.characters.map((c,i)=>({map:plan[i][0],target:plan[i][1],material:MONSTERS[plan[i][1]].material,kills:c.kills,status:c.status,hp:Math.round(c.hp)}))}));
}
