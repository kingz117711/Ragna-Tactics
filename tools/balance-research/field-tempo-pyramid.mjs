// Compare this script's raw output against the live foundation checkout with
// the same seed, party, equipment and tactics:
// node tools/balance-research/field-tempo-pyramid.mjs /path/to/checkout label
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const repo=resolve(process.argv[2]||'.'), name=process.argv[3]||'candidate';
const from=p=>import(pathToFileURL(repo+'/src/'+p));
const {createGame,command,tick,stats,autoAllocationPlan}=await from('sim.js');
const {baseNeed,defaultSkills,STEP}=await from('data.js');
const mapId='pyramid-dungeon', level=40, seconds=900, seeds=[11,12,23,41,64,83,109,211];
const xp=c=>Array.from({length:c.level-1},(_,i)=>baseNeed(i+1)).reduce((a,b)=>a+b,0)+c.exp;
const profiles=['starter','trained'];
for(const profile of profiles)for(const seed of seeds){
 const game=createGame(seed),[a,b]=game.characters;
 for(const [c,job,skills,active] of [[a,'knight',{bash:5,pierce:5},['bash','pierce']],[b,'priest',{heal:5,holy_light:5},['heal','holy_light']]]){
   Object.assign(c,{level,job,jobLevel:24,buildId:null});
   if(profile==='trained')Object.assign(c,{skills,activeSkills:active,activeSkill:active[0]});
   else {Object.assign(c,defaultSkills(job));c.activeSkills=c.activeSkill?[c.activeSkill]:[];}
   c.attributes=autoAllocationPlan(c);
   const st=stats(c);c.hp=st.hp;c.sp=st.sp;
 }
 const ids=[a.id,b.id], xp0=game.characters.reduce((v,c)=>v+xp(c),0), down=new Set();
 assert.equal(command(game,{type:'party',ids}),null);
 assert.equal(command(game,{type:'deploy',ids,mapId}),null);
 const idleMaps=new Set(Object.keys(game.maps).filter(id=>id!==mapId));
 for(let i=0;i<Math.round(seconds/STEP);i++){
   tick(game,STEP,{effects:false,idleMaps});
   for(const c of game.characters)if(c.status==='down')down.add(c.id);
 }
 console.log(JSON.stringify({name,profile,seed,seconds,partyXp:Math.round(game.characters.reduce((v,c)=>v+xp(c),0)-xp0),
   kills:game.milestones.enemiesDefeated??0,downs:down.size,onMap:game.characters.filter(c=>c.mapId===mapId).length,
   lostHp:game.characters.map(c=>Math.round(stats(c).hp-c.hp))}));
}
