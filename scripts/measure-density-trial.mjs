// Compare this command on the first spawn pass and the density trial.
import { command, createGame, stats, tick } from '../src/sim.js';
import { baseNeed, MAPS, mapLevels, STEP } from '../src/data.js';
import { clearFloorLine, onFloor, routeStep } from '../src/dungeon-navigation.js';

const ids=['c1','c2'], seeds=[41,5095,20261203];
const round=n=>Math.round(n*100)/100;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
function order(s,type,params){
  const error=command(s,{type,ids,...params});
  if(error)throw Error(error);
}
function coveredRoute(map,monsters){
  let samples=0,withMobs=0,nearby=0;
  for(const [i,j] of [[0,1],[1,2],[2,0]]){
    let at=map.zones[i],end=map.zones[j],steps=0;
    while(distance(at,end)>.2 && steps++ < 80){
      const next=routeStep(map.id,at,end),length=distance(at,next);
      if(length<.01)throw Error('Disconnected route '+map.id);
      for(let d=0;d<length;d+=5){
        const p={x:at.x+(next.x-at.x)*d/length,y:at.y+(next.y-at.y)*d/length};
        const nearbyCount=monsters.filter(m=>m.hp>0 && distance(m,p)<=12 && clearFloorLine(map.id,p,m)).length;
        samples++;withMobs+=Number(nearbyCount>0);nearby+=nearbyCount;
      }
      at=next;
    }
    if(distance(at,end)>.2)throw Error('Unfinished route '+map.id);
  }
  return {samples,withMobs,meanNearby:round(nearby/samples)};
}
for(const id of ['meadow-west','orc-village']){
  const map=MAPS[id],band=mapLevels(id),level=Math.round((band[0]+band[1])/2);
  const opening=createGame(41);
  const mobs=opening.maps[id].monsters;
  const results={id,level,total:mobs.length,ordinary:mobs.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).length,coverage:coveredRoute(map,mobs),runs:[]};
  for(const seed of seeds){
    for(const zone of [null,1,2]){
      const s=createGame(seed),party=s.characters;
      for(const [i,c] of party.entries()){
        c.level=level;c.job=level<10?'novice':level<40?['swordsman','acolyte'][i]:['knight','priest'][i];
        c.attributes={str:Math.round(level*.48),vit:Math.round(level*.58),dex:Math.round(level*.32)};
        c.hp=stats(c).hp;c.sp=stats(c).sp;
      }
      const initial=s.inventory.zeny;
      order(s,'deploy',{mapId:id});
      // Compare an equal farm duration with the party already at a remote pocket.
      if(zone!==null){
        const {x,y}=map.zones[zone];
        for(const c of party)Object.assign(c,{x,y});
        order(s,"rally",{mapId:id,point:{x,y}});
      }
      let offFloor=0;
      const tickTimes=[];
      for(let t=0;t<180/STEP;t++){
        const then=performance.now();
        tick(s,STEP,{effects:false});
        tickTimes.push(performance.now()-then);
        if(t%10===0)offFloor+=party.filter(c=>c.mapId===id && !onFloor(id,c)).length;
      }
      const xp=party.reduce((total,c)=>{
        let earned=c.exp;
        for(let crossed=level;crossed<c.level;crossed++)earned+=baseNeed(crossed);
        return total+earned;
      },0);
      const p95Ms=round(tickTimes.sort((a,b)=>a-b)[Math.floor(tickTimes.length*.95)]);
      results.runs.push({seed,zone,p95Ms,kills:s.milestones.enemiesDefeated??0,xp:round(xp),zeny:s.inventory.zeny-initial,
        materials:sum(s.inventory.materials),cards:sum(s.inventory.cards),survived:party.filter(c=>c.hp>0).length,offFloor});
    }
  }
  console.log(JSON.stringify(results));
}
