// Run with node tools/balance-research/area-xp-sample.mjs from the game checkout.
// Seeded snapshots measure farming XP, not a played 168-hour progression.
import {pathToFileURL} from 'node:url';
const src=pathToFileURL(process.cwd()+'/src/');
const {MAPS,mapLevels,baseNeed,MAX_BASE_LEVEL}=await import(new URL('data.js',src));
const {createGame,command,advance,stats,autoAllocationPlan}=await import(new URL('sim.js',src));
const anchors=[
 [1,'meadow'],[4,'meadow-west'],[8,'prontera-culvert-2f'],[13,'morroc-mesa'],[18,'labyrinth-outer'],
 [24,'byalan-grotto'],[30,'ant-hell'],[36,'mjolnir-foundry'],[42,'pyramid-1f'],[49,'pyramid-crypt'],
 [55,'orc-outpost'],[61,'orc-village'],[68,'orc-dungeon'],[75,'clock-belfry'],[82,'clock-tower'],
 [89,'glast-churchyard'],[96,'juno-field'],[103,'magma-dungeon'],[111,'ice-sanctum'],[118,'abyss-lake'],
 [124,'abyss-sanctum'],[131,'biolabs-2f'],[138,'biolabs-vanguard'],[144,'biolabs-crucible'],[149,'biolabs-crucible'],
];
const filter=process.env.LEVELS?.split(',').map(Number),duration=Number(process.env.SECONDS_TOTAL??150);
const cohorts=process.env.HOLDOUT ? [[9011,false],[6577,true]] : [[41,false],[5095,true],[20261203,false],[79291,true]];
const jobs=(level,support)=>level<10?'novice':level<40?support?'acolyte':'swordsman':level<99?support?'priest':'knight':support?'archBishop':'runeKnight';
function loadout(c,level,support){
 c.level=level;c.job=jobs(level,support);c.attributes=autoAllocationPlan(c);
 // Fixed, achievable pieces without rare cards, pets, or perfect-stat bonuses.
 const pieces={weapon:support?'rod':level>=10?'sword':'knife',armor:level>=55?'full_plate':'cotton_shirt'};
 if(support)pieces.armor='cotton_shirt';
 if(level>=20)pieces.shield='guard';
 if(level>=40){pieces.garment='muffler';pieces.footwear='boots';}
 c.gear=Object.fromEntries(Object.entries(pieces).map(([slot,itemId])=>[slot,{uid:'sample_'+slot,itemId,refine:level>=75?3:0,affixes:[],cards:[]}]));
 c.hp=stats(c).hp;c.sp=stats(c).sp;
}
const total=(l,c)=>{
 let earned=c.exp;
 for(let i=l;i<c.level;i++)earned+=baseNeed(i);
 return earned;
};
const round=n=>Math.round(n*100)/100;
for(const [level,mapId] of anchors){
 if(filter&&!filter.includes(level))continue;
 const [min,max]=mapLevels(mapId);
 if(!MAPS[mapId]||MAPS[mapId].boss||level<min||level>max+1)throw Error(mapId+' not suitable for '+level);
 const result={level,mapId,population:null,solo:[],duo:[]};
 for(const [seed,offline] of cohorts)for(const mode of ['solo','duo']){
  const s=createGame(seed), party=s.characters.slice(0,mode==='solo'?1:2),ids=party.map(c=>c.id);
  party.forEach((c,i)=>loadout(c,level,i===1));
  if(mode==='duo'){const e=command(s,{type:'party',ids});if(e)throw Error(e);}
  const err=command(s,{type:'deploy',ids,mapId});if(err)throw Error(err);
  const field=s.maps[mapId];result.population=field.monsters.length;
  const earned=party.map(()=>0);
  for(let t=0;t<duration;t+=10){
   advance(s,Math.min(10,duration-t),{offline,effects:false});
   for(const [i,c] of party.entries()){
    if(c.level===level)continue;
    earned[i]+=total(level,c);c.level=level;c.exp=0;
    if(c.hp>0){c.hp=Math.min(c.hp,stats(c).hp);c.sp=Math.min(c.sp,stats(c).sp);}
   }
  }
  const hours=duration/3600;
  const rates=party.map((c,i)=>round((earned[i]+total(level,c))/hours));
  result[mode].push({seed,offline,rates,down:party.filter(c=>c.hp<=0).length,kills:s.milestones.enemiesDefeated??0});
 }
 console.log(JSON.stringify(result));
}
