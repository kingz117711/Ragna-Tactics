import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));
const engine=resolve(process.env.RT_COMPARE_BASE??root);
process.env.RT_LAB_SOURCE=engine;
const {configure}=await import('./combat-tuning-fixtures.mjs');
const imp=(n)=>import(pathToFileURL(join(engine,'src',n+'.js')));
const {createGame,character,command,tick,stats}=await imp('sim');
const {MAPS,classBuilds,STEP}=await imp('data');
const {onFloor,sameFloorRoom,clearFloorLine}=await imp('dungeon-navigation');
const scenarios=[['arena',35,['swordsman','acolyte','mage','archer']],['lair',38,['swordsman','acolyte','thief','archer']],['biolabs-3f',150,['ranger','royalGuard','archBishop','runeKnight','genetic']]];
for(const [map,lv,jobs] of scenarios)for(const seed of [12,170]){
 const s=createGame(seed);
 s.characters.push(...Array.from({length:jobs.length-2},(_,i)=>character('c'+(i+3),'QA '+i)));
 jobs.forEach((job,i)=>configure({characters:[s.characters[i]]},job,classBuilds(job)[0],lv));
 const ids=s.characters.map(c=>c.id);
 assert.equal(command(s,{type:'party',ids}),null);assert.equal(command(s,{type:'deploy',ids,mapId:map}),null);
 const foe=s.maps[map].monsters.find(m=>m.kind===MAPS[map].monster);
 const max=foe.hp, idleMaps=new Set(Object.keys(MAPS).filter(k=>k!==map));
 const points=[[-2,0],[0,-2],[2,0],[0,1.5],[-1.4,-1.4]].map(([x,y])=>({x:foe.x+x,y:foe.y+y})).filter(p=>onFloor(map,p)&&sameFloorRoom(map,foe,p)&&clearFloorLine(map,foe,p));
 for(const [i,c] of s.characters.entries()){
  const pos=points[0]??foe;const st=stats(c);
  Object.assign(c,{x:pos.x,y:pos.y,home:{x:pos.x,y:pos.y},order:'focus',targetId:foe.id,
   hp:st.hp,sp:st.sp,autoBattle:{enabled:true,wholeMap:true,target:'all',radius:32,standing:false},
   tactics:{...c.tactics,autoSkill:true,healAt:.65,potionAt:.60,spPotionAt:.50,retreatAt:0}});
 }
 let elapsed=0,patterns=0,prev=null;const downs=new Set(),floor=s.characters.map(()=>1);
 for(let i=0;i<8000;i++){
   tick(s,STEP,{idleMaps});elapsed=(i+1)*STEP;
   if(s.maps[map].telegraph&&prev!==s.maps[map].telegraph)patterns++;
   prev=s.maps[map].telegraph;
   for(const [j,c] of s.characters.entries()){floor[j]=Math.min(floor[j],c.hp/stats(c).hp);if(c.hp<=0)downs.add(c.id);}
   if(s.maps[map].bossDefeated||downs.size===jobs.length)break;
 }
 console.log(JSON.stringify({map,seed,max,elapsed,cleared:Boolean(s.maps[map].bossDefeated),patterns,red:s.characters.reduce((x,c)=>x+120-c.travelPack.red_potion,0),blue:s.characters.reduce((x,c)=>x+120-c.travelPack.blue_potion,0),downs:[...downs],floor}));
}
