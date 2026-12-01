// Resource throughput probe; this fixed-level synthetic setup does not test natural progression.
import {createGame,character,command,advance,stats,autoAllocationPlan} from '../../src/sim.js';
import {MONSTERS,defaultSkills} from '../../src/data.js';
for(const m of Object.values(MONSTERS)){m.exp=0;m.jobExp=0;}
for(const seed of [11,22,33,44,55]){
 const s=createGame(seed);while(s.characters.length<5)s.characters.push(character(`c${s.characters.length+1}`,'Test'));
 const plans=[['meadow','poring'],['meadow','poring'],['forest','willow'],['forest','willow'],['pyramid-dungeon','mummy']];
 for(let i=0;i<5;i++){const c=s.characters[i];c.level=150;c.job='ranger';c.attributes=autoAllocationPlan(c);Object.assign(c,defaultSkills('ranger'));c.gear={weapon:{itemId:'glorious_hunter_bow_1743',refine:4,cards:[],affixes:[]}};c.hp=stats(c).hp;c.sp=stats(c).sp;
  let e=command(s,{type:'deploy',ids:[c.id],mapId:plans[i][0]});if(e)throw Error(e);
  e=command(s,{type:'auto-battle',ids:[c.id],enabled:true,target:plans[i][1],radius:32,wholeMap:true});if(e)throw Error(e);
 }
 advance(s,600,{effects:false});const mats=s.inventory.materials;console.log(JSON.stringify({seed,seconds:600,jellopy:mats.Jellopy||0,resin:mats.Resin||0,rottenBandage:mats['Rotten Bandage']||0,characters:s.characters.map(c=>({kills:c.kills,status:c.status,hp:Math.round(c.hp)}))}));
}
