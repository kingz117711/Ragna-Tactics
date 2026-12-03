import {createGame,command,tick,stats} from '../src/sim.js';
import {MAPS,mapLevels,STEP} from '../src/data.js';
import {clearFloorLine,onFloor} from '../src/dungeon-navigation.js';
const candidates=process.env.MAPS?.split(',')??['meadow','meadow-west','forest','prontera-culvert','orc-village','juno-field','magma-dungeon','abyss-lake','ant-hell-hive','orc-altar','biolabs-crucible'];
const seconds=Number(process.env.SECONDS_TOTAL??180);
const seeds=[20261203,41,5095];
const round=n=>+n.toFixed(1);
for(const id of candidates){
 const map=MAPS[id],band=mapLevels(id);
 if(!map||map.boss||!band)continue;
 const level=Math.round((band[0]+band[1])/2);
 const scenarios=[];
 for(const seed of seeds){
  const s=createGame(seed),party=s.characters;
  for(const [i,c] of party.entries()){
   c.level=level;c.job=level<10?'novice':level<40?['swordsman','acolyte'][i]:level<99?['knight','priest'][i]:['lordKnight','highPriest'][i];
   c.attributes={str:Math.min(75,Math.round(level*.48)),vit:Math.min(80,Math.round(level*.58)),dex:Math.min(65,Math.round(level*.32))};
   c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  const ids=party.map(c=>c.id),err=command(s,{type:'deploy',ids,mapId:id});
  if(err)throw Error(id+': '+err);
  const field=s.maps[id],mobs=field.monsters;
  let firstFight=null,maxQuiet=0,quiet=0,totalNearby=0,samples=0,offFloor=0,lastCombat=s.time,killGap=0,lastKill=0,kills=0;
  for(let i=0;i<Math.ceil(seconds/STEP);i++){
   tick(s,STEP,{effects:false});
   const k=party.reduce((n,c)=>n+c.kills,0);
   if(k!==kills){killGap=Math.max(killGap,s.time-lastKill);lastKill=s.time;kills=k;}
   if(i%10!==0)continue;
   const live=party.filter(c=>c.hp>0&&c.mapId===id);
   if(!live.length)break;
   offFloor+=live.filter(c=>!onFloor(id,c)).length;
   const near=mobs.filter(m=>m.hp>0&&live.some(c=>Math.hypot(c.x-m.x,c.y-m.y)<=12&&clearFloorLine(id,c,m))).length;
   const fighting=mobs.some(m=>m.hp>0&&live.some(c=>m.targetId===c.id&&Math.hypot(c.x-m.x,c.y-m.y)<=9&&clearFloorLine(id,c,m))) || live.some(c=>c.attackFlash>0||c.cast);
   if(fighting){firstFight??=s.time;quiet=0;lastCombat=s.time;}
   else quiet++;
   maxQuiet=Math.max(maxQuiet,quiet);totalNearby+=near;samples++;
  }
  scenarios.push({seed,firstFight:firstFight===null?null:round(firstFight),maxQuiet,killGap:round(killGap),kills,survivors:party.filter(c=>c.hp>0).length,near:round(totalNearby/Math.max(1,samples)),lastFight:round(lastCombat),offFloor});
 }
 console.log(JSON.stringify({id,level,count:map.count,scenarios}));
}
